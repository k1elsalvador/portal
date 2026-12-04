import { Fragment, useCallback, useEffect, useState } from 'react'
import { sendCommand } from '../../lib/commands'
import type { IncomingListParams, IncomingPayment, IncomingPaymentStatus, TransactionPath } from '../../lib/protocol'
import { Pill, type PillTone } from '../../components/kit'
import { formatSats } from '../../lib/format'
import { ErrorNotice, LoadingNotice, NoResponseNotice, NotSupportedNotice, type KioskCtx } from './shared'
import { useT } from '../../lib/i18n/LocaleContext'
import dict from '../../lib/i18n/dict/kioskIncoming'

/** The kiosk caps incoming.list at 25 per page (so a page of payer-written notes always fits the
 * NIP-44 size limit) -- asking for more just gets 25 back, so ask for exactly that. */
const PAGE_SIZE = 25

type DateRange = 'all' | 'today' | '7d' | '30d' | 'custom'

const STATUS_TONES: Record<IncomingPaymentStatus, PillTone> = {
  COMPLETED: 'ok',
  PENDING: 'warn',
  FAILED: 'danger',
}

function pathTone(path: TransactionPath | null | undefined): PillTone {
  return path === 'ON_CHAIN' ? 'blue' : path === 'LIGHTNING' ? 'orange' : 'neutral'
}

function shortRef(ref: string): string {
  return ref.length > 16 ? `${ref.slice(0, 8)}…${ref.slice(-6)}` : ref
}

/** `<input type="date">` value -> local midnight (not UTC midnight, which `new Date('YYYY-MM-DD')`
 * gives and which would shift the day for any operator west of Greenwich). */
function localMidnight(dateValue: string): number {
  return new Date(`${dateValue}T00:00:00`).getTime()
}

function formatDateTime(epochMs: number): string {
  return new Date(epochMs).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function IncomingTab({ ctx }: { ctx: KioskCtx }) {
  const t = useT(dict)
  if (!ctx.supports('incoming.list')) return <NotSupportedNotice feature={t.featureName} />
  return <IncomingTabInner ctx={ctx} />
}

type PageState =
  | { kind: 'loading' }
  | { kind: 'ok'; items: IncomingPayment[]; totalCount: number; completedSats: number; page: number }
  | { kind: 'no-response' }
  | { kind: 'error'; message: string }

function IncomingTabInner({ ctx }: { ctx: KioskCtx }) {
  const [path, setPath] = useState<TransactionPath | ''>('')
  const [status, setStatus] = useState<IncomingPaymentStatus | ''>('')
  const [range, setRange] = useState<DateRange>('30d')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [state, setState] = useState<PageState>({ kind: 'loading' })
  const [expandedId, setExpandedId] = useState<string>()
  const [exporting, setExporting] = useState<string>()
  const t = useT(dict)

  const pathLabel = useCallback(
    (p: TransactionPath | null | undefined): string => (p === 'ON_CHAIN' ? t.onChain : p === 'LIGHTNING' ? t.lightning : t.dash),
    [t],
  )

  /** `page` is 1-based on the wire -- the kiosk clamps anything lower to 1. */
  const buildParams = useCallback(
    (page: number): IncomingListParams => {
      const params: IncomingListParams = { page, pageSize: PAGE_SIZE }
      if (path) params.path = path
      if (status) params.status = status
      const now = Date.now()
      if (range === 'today') {
        const start = new Date()
        start.setHours(0, 0, 0, 0)
        params.from = start.getTime()
      } else if (range === '7d') {
        params.from = now - 7 * 24 * 3600_000
      } else if (range === '30d') {
        params.from = now - 30 * 24 * 3600_000
      } else if (range === 'custom') {
        if (customFrom) params.from = localMidnight(customFrom)
        // `to` is exclusive for incoming.list, so the next day's midnight includes the whole "to" day.
        if (customTo) params.to = localMidnight(customTo) + 24 * 3600_000
      }
      return params
    },
    [path, status, range, customFrom, customTo],
  )

  const load = useCallback(
    (page: number) => {
      setState({ kind: 'loading' })
      setExpandedId(undefined)
      void sendCommand('incoming.list', buildParams(page), {
        signer: ctx.signer,
        kioskPubkeyHex: ctx.pubkeyHex,
        relays: ctx.relays,
      }).then((result) => {
        if (result.kind === 'ok') {
          const items = result.result.items ?? []
          setState({
            kind: 'ok',
            items,
            totalCount: result.result.totalCount ?? items.length,
            completedSats: result.result.completedSats ?? 0,
            page,
          })
        } else if (result.kind === 'timeout') {
          setState({ kind: 'no-response' })
        } else {
          setState({ kind: 'error', message: result.error })
        }
      })
    },
    [buildParams, ctx.signer, ctx.pubkeyHex, ctx.relays],
  )

  // Loads once per filter change -- deliberately no auto-refresh: each call can make the kiosk
  // re-check its Lightning wallet and pending on-chain deposits, so it shouldn't be polled.
  useEffect(() => {
    load(1)
  }, [load])

  async function exportCsv() {
    // No CSV method over Nostr -- built client-side by paging the full filtered list 25 at a time.
    setExporting(t.export.preparing)
    const byId = new Map<string, IncomingPayment>()
    let totalCount = Infinity
    for (let page = 1; byId.size < totalCount; page += 1) {
      const pages = Number.isFinite(totalCount) ? Math.max(1, Math.ceil(totalCount / PAGE_SIZE)) : 1
      setExporting(t.export.fetchingPage(page, Math.max(page, pages)))
      const result = await sendCommand('incoming.list', buildParams(page), {
        signer: ctx.signer,
        kioskPubkeyHex: ctx.pubkeyHex,
        relays: ctx.relays,
      })
      if (result.kind !== 'ok') {
        setExporting(undefined)
        window.alert(result.kind === 'timeout' ? t.export.stoppedMidExport : t.export.errorAnswered(result.error))
        return
      }
      const pageItems = result.result.items ?? []
      totalCount = result.result.totalCount ?? 0
      // De-dupe on the opaque id: a payment landing mid-export shifts every later page by one.
      for (const item of pageItems) byId.set(item.id, item)
      // Stop on an empty page, or one page past the last (covers rows shifting mid-export) --
      // never trust the de-duped count alone to end the loop.
      if (pageItems.length === 0 || page > Math.ceil(totalCount / PAGE_SIZE)) break
    }

    // Headers and enum values stay in English on purpose -- a data export meant to be parsed, not
    // UI chrome (same as the Transactions export).
    const header = [
      'id', 'timestamp', 'status', 'path', 'amountSats', 'feeSats', 'reference', 'vout', 'address',
      'method', 'note', 'confirmedAt', 'isBackfill',
    ]
    const cell = (value: unknown) => {
      let s = value === null || value === undefined ? '' : String(value)
      // `note` is written by whoever paid the kiosk: stop a spreadsheet from running it as a formula.
      if (typeof value === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
    }
    const lines = [header.join(',')]
    for (const p of byId.values()) {
      lines.push(
        [
          p.id, new Date(p.timestamp).toISOString(), p.status, p.path, p.amountSats, p.feeSats, p.reference,
          p.vout, p.address, p.method, p.note,
          p.confirmedAtMs == null ? null : new Date(p.confirmedAtMs).toISOString(),
          p.isBackfill ? 'true' : 'false',
        ]
          .map(cell)
          .join(','),
      )
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `incoming-${ctx.record.label.replace(/[^\w-]+/g, '_')}-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
    setExporting(undefined)
  }

  const totalPages = state.kind === 'ok' ? Math.max(1, Math.ceil(state.totalCount / PAGE_SIZE)) : 1
  const anyBackfill = state.kind === 'ok' && state.items.some((p) => p.isBackfill)
  const filterLabelStyle = {
    margin: 0,
    fontSize: 10.5,
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    color: 'var(--faint)',
  } as const

  /** Short one-liner for the table: payer note (Lightning) or txid (on-chain). Plain text only. */
  const summaryText = (p: IncomingPayment): string =>
    p.path === 'LIGHTNING' ? (p.note ?? (p.method ? (t.detail.methodLabels[p.method] ?? p.method) : t.dash)) : shortRef(p.reference)

  return (
    <>
      <div className="row" style={{ gap: 14, flexWrap: 'wrap', marginBottom: 8 }}>
        <h2 className="section-title" style={{ margin: 0, flex: 1 }}>
          {t.title}
        </h2>
        <button type="button" className="btn" disabled={exporting !== undefined} onClick={() => void exportCsv()}>
          {exporting ?? t.export.exportCsv}
        </button>
      </div>
      <p className="muted" style={{ margin: '0 0 16px', lineHeight: 1.55 }}>
        {t.intro}
      </p>

      <div className="card" style={{ padding: '14px 16px', display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div className="stack" style={{ gap: 5 }}>
          <label className="field-label" htmlFor="inc-path" style={filterLabelStyle}>
            {t.filters.path}
          </label>
          <select id="inc-path" className="input" value={path} onChange={(e) => setPath(e.target.value as TransactionPath | '')}>
            <option value="">{t.filters.allPaths}</option>
            <option value="ON_CHAIN">{t.onChain}</option>
            <option value="LIGHTNING">{t.lightning}</option>
          </select>
        </div>
        <div className="stack" style={{ gap: 5 }}>
          <label className="field-label" htmlFor="inc-range" style={filterLabelStyle}>
            {t.filters.dateRange}
          </label>
          <select id="inc-range" className="input" value={range} onChange={(e) => setRange(e.target.value as DateRange)}>
            <option value="30d">{t.filters.last30Days}</option>
            <option value="7d">{t.filters.last7Days}</option>
            <option value="today">{t.filters.today}</option>
            <option value="all">{t.filters.allTime}</option>
            <option value="custom">{t.filters.customRange}</option>
          </select>
        </div>
        {range === 'custom' && (
          <>
            <div className="stack" style={{ gap: 5 }}>
              <label className="field-label" htmlFor="inc-from" style={filterLabelStyle}>
                {t.filters.from}
              </label>
              <input id="inc-from" className="input" type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} />
            </div>
            <div className="stack" style={{ gap: 5 }}>
              <label className="field-label" htmlFor="inc-to" style={filterLabelStyle}>
                {t.filters.to}
              </label>
              <input id="inc-to" className="input" type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} />
            </div>
          </>
        )}
        <div className="stack" style={{ gap: 5 }}>
          <label className="field-label" htmlFor="inc-status" style={filterLabelStyle}>
            {t.filters.status}
          </label>
          <select id="inc-status" className="input" value={status} onChange={(e) => setStatus(e.target.value as IncomingPaymentStatus | '')}>
            <option value="">{t.filters.allStatuses}</option>
            {(Object.keys(t.statusLabels) as IncomingPaymentStatus[]).map((value) => (
              <option key={value} value={value}>
                {t.statusLabels[value]}
              </option>
            ))}
          </select>
        </div>
        {state.kind === 'ok' && (
          <div className="faint" style={{ marginLeft: 'auto', paddingBottom: 9 }}>
            {t.summary(state.totalCount, formatSats(state.completedSats))}
          </div>
        )}
      </div>

      {state.kind === 'loading' && <LoadingNotice what={t.loadingWhat} />}
      {state.kind === 'no-response' && <NoResponseNotice onRetry={() => load(1)} />}
      {state.kind === 'error' && <ErrorNotice message={state.message} onRetry={() => load(1)} />}

      {state.kind === 'ok' && (
        <>
          <div className="table-wrap txn-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t.table.date}</th>
                  <th>{t.table.path}</th>
                  <th className="num">{t.table.amount}</th>
                  <th>{t.table.details}</th>
                  <th>{t.table.status}</th>
                </tr>
              </thead>
              <tbody>
                {state.items.map((p) => (
                  <Fragment key={p.id}>
                    <tr className="clickable" onClick={() => setExpandedId(expandedId === p.id ? undefined : p.id)}>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {new Date(p.timestamp).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                        {p.isBackfill && t.backfillMarker}
                        <div className="faint" style={{ fontSize: 10.5 }}>
                          {new Date(p.timestamp).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </td>
                      <td>
                        <Pill tone={pathTone(p.path)}>{pathLabel(p.path)}</Pill>
                      </td>
                      <td className="num" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {formatSats(p.amountSats)} sats
                      </td>
                      <td
                        className={p.path === 'ON_CHAIN' ? 'mono' : undefined}
                        style={{ maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--muted)', fontSize: p.path === 'ON_CHAIN' ? 11 : undefined }}
                      >
                        {summaryText(p)}
                      </td>
                      <td>
                        <Pill tone={STATUS_TONES[p.status] ?? 'neutral'}>{t.statusLabels[p.status] ?? p.status ?? t.dash}</Pill>
                      </td>
                    </tr>
                    {expandedId === p.id && (
                      <tr>
                        <td colSpan={5} style={{ background: 'var(--bg-subtle)' }}>
                          <IncomingDetail payment={p} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
                {state.items.length === 0 && (
                  <tr>
                    <td colSpan={5} className="muted" style={{ textAlign: 'center', padding: 24 }}>
                      {t.table.noMatches}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="txn-cards" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {state.items.map((p) => (
              <div key={p.id} className="card" style={{ margin: 0, padding: '14px 16px' }} onClick={() => setExpandedId(expandedId === p.id ? undefined : p.id)}>
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 9 }}>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 700 }}>{formatSats(p.amountSats)} sats</div>
                    <div className="faint" style={{ fontSize: 11 }}>
                      {formatDateTime(p.timestamp)}
                      {p.isBackfill && t.backfillMarker}
                    </div>
                  </div>
                  <Pill tone={STATUS_TONES[p.status] ?? 'neutral'}>{t.statusLabels[p.status] ?? p.status ?? t.dash}</Pill>
                </div>
                <div className="row" style={{ gap: 8, alignItems: 'center', minWidth: 0 }}>
                  <Pill tone={pathTone(p.path)}>{pathLabel(p.path)}</Pill>
                  <span className="muted" style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
                    {summaryText(p)}
                  </span>
                </div>
                {expandedId === p.id && <IncomingDetail payment={p} />}
              </div>
            ))}
            {state.items.length === 0 && <div className="card muted" style={{ margin: 0, textAlign: 'center' }}>{t.table.noMatches}</div>}
          </div>

          <div className="row" style={{ justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
            <div className="faint">
              {state.totalCount === 0
                ? t.pagination.zero
                : t.pagination.range((state.page - 1) * PAGE_SIZE + 1, (state.page - 1) * PAGE_SIZE + state.items.length, state.totalCount)}
            </div>
            <div className="row" style={{ gap: 5 }}>
              <button type="button" className="page-btn" disabled={state.page <= 1} onClick={() => load(state.page - 1)}>
                {t.pagination.prev}
              </button>
              <span className="page-btn active">{state.page}</span>
              <button type="button" className="page-btn" disabled={state.page >= totalPages} onClick={() => load(state.page + 1)}>
                {t.pagination.next}
              </button>
            </div>
          </div>
          {anyBackfill && (
            <p className="faint" style={{ margin: '12px 0 0', fontSize: 11.5 }}>
              {t.backfillLegend}
            </p>
          )}
          <p className="faint" style={{ margin: '12px 0 0', fontSize: 11.5, lineHeight: 1.5 }}>
            {t.footerNote}
          </p>
        </>
      )}
    </>
  )
}

function IncomingDetail({ payment: p }: { payment: IncomingPayment }) {
  const t = useT(dict)
  const onChain = p.path === 'ON_CHAIN'

  return (
    // Row/card click toggles the detail closed -- swallow clicks inside it (the explorer link,
    // selecting text to copy) so they don't collapse the panel they're in.
    <div style={{ padding: '10px 2px', fontSize: 12.5 }} onClick={(e) => e.stopPropagation()}>
      {p.isBackfill && <div className="notice-warn">{t.detail.backfillNote}</div>}

      <div className="fact-row">
        <div className="fact-label" style={{ width: 150 }}>{t.detail.amount}</div>
        <div style={{ fontWeight: 700 }}>{formatSats(p.amountSats)} sats</div>
      </div>
      {p.feeSats != null && (
        <div className="fact-row">
          <div className="fact-label" style={{ width: 150 }}>{t.detail.fee}</div>
          <div>{formatSats(p.feeSats)} sats</div>
        </div>
      )}
      <div className="fact-row">
        <div className="fact-label" style={{ width: 150 }}>{onChain ? t.detail.firstDetected : t.detail.received}</div>
        <div>{formatDateTime(p.timestamp)}</div>
      </div>
      {onChain && (
        <div className="fact-row">
          <div className="fact-label" style={{ width: 150 }}>{t.detail.confirmed}</div>
          <div>{p.confirmedAtMs == null ? t.detail.notConfirmed : formatDateTime(p.confirmedAtMs)}</div>
        </div>
      )}
      {p.method != null && (
        <div className="fact-row">
          <div className="fact-label" style={{ width: 150 }}>{t.detail.method}</div>
          <div>{t.detail.methodLabels[p.method] ?? p.method}</div>
        </div>
      )}

      {p.note != null && p.note !== '' && (
        <>
          <h4 className="card-heading">{t.detail.note}</h4>
          {/* Payer-controlled text: rendered as a plain React text node (escaped), never as HTML. */}
          <div className="mono-box" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{p.note}</div>
          <div className="faint" style={{ fontSize: 11, marginTop: 4, marginBottom: 14 }}>{t.detail.noteWarning}</div>
        </>
      )}

      {onChain && p.address != null && (
        <>
          <h4 className="card-heading">{t.detail.address}</h4>
          <div className="mono-box" style={{ wordBreak: 'break-all', marginBottom: 14 }}>{p.address}</div>
        </>
      )}

      <h4 className="card-heading" style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
        <span>{onChain ? t.detail.onchainTxId : t.detail.lightningPaymentId}</span>
        {onChain && p.vout != null && <span className="faint" style={{ textTransform: 'none', letterSpacing: 0 }}>{t.detail.output(p.vout)}</span>}
        {onChain && /^[0-9a-fA-F]{64}$/.test(p.reference) && (
          <a
            href={`https://mempool.space/tx/${p.reference}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{ fontWeight: 600, textTransform: 'none', letterSpacing: 0 }}
          >
            {t.detail.viewOnMempool} ↗
          </a>
        )}
      </h4>
      <div className="mono-box" style={{ wordBreak: 'break-all' }}>{p.reference}</div>
    </div>
  )
}
