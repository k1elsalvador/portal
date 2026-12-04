import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { sendCommand } from '../../lib/commands'
import type {
  DashboardTransactionMetrics,
  PurchaseRecord,
  TransactionPath,
  TransactionStatus,
  TransactionsListParams,
} from '../../lib/protocol'
import { Pill, type PillTone } from '../../components/kit'
import { formatSats } from '../../lib/format'
import {
  ErrorNotice,
  LoadingNotice,
  NoResponseNotice,
  NotSupportedNotice,
  type KioskCtx,
} from './shared'
import { useT } from '../../lib/i18n/LocaleContext'
import dict from '../../lib/i18n/dict/kioskTransactions'

const PAGE_SIZE = 50
const EXPORT_PAGE_SIZE = 200

type DateRange = 'all' | 'today' | '7d' | '30d' | 'custom'

const STATUS_TONES: Record<TransactionStatus, PillTone> = {
  SUCCESS: 'ok',
  FAILED: 'danger',
  PENDING: 'warn',
  ABANDONED: 'purple',
  IN_PROGRESS: 'neutral',
}

function pathTone(path: TransactionPath | null): PillTone {
  return path === 'ON_CHAIN' ? 'blue' : path === 'LIGHTNING' ? 'orange' : 'neutral'
}

// Wire-data note: the DTOs type optional fields as `T | null`, but a real kiosk's JSON
// serializer may omit them entirely (undefined). Every guard on kiosk-sent values here is
// nullish (`== null`), never strict `=== null` -- a strict check let undefined through to
// `.toLocaleString()` and crashed this tab against real hardware.
function money(amount: number | null | undefined, currency: string, fractionDigits = 2): string {
  if (amount == null) return '—'
  return `${currency} ${amount.toLocaleString('en-US', { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits })}`
}

/** Short human duration for time-to-fulfillment -- formatSats/formatAgo don't fit ("ago" phrasing
 * is wrong here, and on-chain fulfillment can run to hours where mm:ss reads oddly). Sub-second
 * fulfillment (the common Lightning case) reads as "<1s" rather than rounding down to "0s". */
function formatFulfillmentDuration(ms: number): string {
  if (ms < 1000) return '<1s'
  const totalSeconds = Math.round(ms / 1000)
  if (totalSeconds < 60) return `${totalSeconds}s`
  const totalMinutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  if (totalMinutes < 60) return seconds === 0 ? `${totalMinutes}m` : `${totalMinutes}m ${seconds}s`
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`
}

export function TransactionsTab({ ctx }: { ctx: KioskCtx }) {
  const t = useT(dict)
  if (!ctx.supports('transactions.list')) return <NotSupportedNotice feature={t.featureName} />
  return <TransactionsTabInner ctx={ctx} />
}

type PageState =
  | { kind: 'loading' }
  | { kind: 'ok'; items: PurchaseRecord[]; totalCount: number; page: number }
  | { kind: 'no-response' }
  | { kind: 'error'; message: string }

function TransactionsTabInner({ ctx }: { ctx: KioskCtx }) {
  const [path, setPath] = useState<TransactionPath | ''>('')
  const [status, setStatus] = useState<TransactionStatus | ''>('')
  const [range, setRange] = useState<DateRange>('30d')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [page, setPage] = useState(0)
  const [state, setState] = useState<PageState>({ kind: 'loading' })
  const [expandedId, setExpandedId] = useState<number>()
  const [exporting, setExporting] = useState<string>()
  const t = useT(dict)

  const pathLabel = useCallback(
    (p: TransactionPath | null): string => (p === 'ON_CHAIN' ? t.onChain : p === 'LIGHTNING' ? t.lightning : t.dash),
    [t],
  )

  const buildParams = useCallback(
    (pageIndex: number, pageSize: number): TransactionsListParams => {
      // The UI counts pages from 0 but the wire is 1-based (the kiosk clamps anything lower to 1):
      // sending pageIndex as-is made page 0 and page 1 both return the first page, so "Next" showed
      // the same rows again and CSV exports duplicated the first page.
      const params: TransactionsListParams = { page: pageIndex + 1, pageSize }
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
        if (customFrom) params.from = new Date(customFrom).getTime()
        if (customTo) params.to = new Date(customTo).getTime() + 24 * 3600_000 - 1 // inclusive day
      }
      return params
    },
    [path, status, range, customFrom, customTo],
  )

  const load = useCallback(
    (pageIndex: number) => {
      setState({ kind: 'loading' })
      setExpandedId(undefined)
      void sendCommand('transactions.list', buildParams(pageIndex, PAGE_SIZE), {
        signer: ctx.signer,
        kioskPubkeyHex: ctx.pubkeyHex,
        relays: ctx.relays,
      }).then((result) => {
        if (result.kind === 'ok') {
          const items = result.result.items ?? []
          setState({ kind: 'ok', items, totalCount: result.result.totalCount ?? items.length, page: pageIndex })
        } else if (result.kind === 'timeout') {
          setState({ kind: 'no-response' })
        } else {
          setState({ kind: 'error', message: result.error })
        }
      })
    },
    [buildParams, ctx.signer, ctx.pubkeyHex, ctx.relays],
  )

  useEffect(() => {
    setPage(0)
    load(0)
  }, [load])

  const currency = state.kind === 'ok' ? (state.items[0]?.currency ?? '') : ''

  async function exportCsv() {
    // No CSV endpoint exists over Nostr -- built client-side by paging the full filtered list.
    setExporting(t.export.preparing)
    const rows: PurchaseRecord[] = []
    let pageIndex = 0
    for (;;) {
      setExporting(t.export.fetchingPage(pageIndex + 1))
      const result = await sendCommand('transactions.list', buildParams(pageIndex, EXPORT_PAGE_SIZE), {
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
      rows.push(...pageItems)
      if (rows.length >= (result.result.totalCount ?? rows.length) || pageItems.length === 0) break
      pageIndex += 1
    }

    // CSV column headers and cell values (e.g. "coin"/"bill") stay in English on purpose -- this
    // is a structured data export meant to be reopened/parsed, not UI chrome, and translating it
    // risks breaking any downstream tooling built against these exact column names.
    const header = [
      'id', 'timestamp', 'status', 'path', 'fiatAmount', 'currency', 'commissionRate', 'exchangeRate',
      'satsAmount', 'actualSatsAmount', 'feeSats', 'destination', 'paymentReference', 'errorMessage',
      'balanceAfterSats', 'fulfilledAt', 'timeToFulfillmentSeconds', 'cashInsertion',
    ]
    const escape = (value: unknown) => {
      const s = value === null || value === undefined ? '' : String(value)
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
    }
    const lines = [header.join(',')]
    for (const r of rows) {
      lines.push(
        [
          r.id, new Date(r.timestamp).toISOString(), r.status, r.path ?? '', r.fiatAmount, r.currency,
          r.commissionRate, r.exchangeRate ?? '', r.satsAmount ?? '', r.actualSatsAmount ?? '', r.feeSats ?? '',
          r.destination ?? '', r.paymentReference ?? '', r.errorMessage ?? '', r.balanceAfterSats ?? '',
          r.fulfilledAtMs == null ? '' : new Date(r.fulfilledAtMs).toISOString(),
          r.fulfilledAtMs == null ? '' : Math.round((r.fulfilledAtMs - r.timestamp) / 1000),
          (r.cashInsertion ?? []).map((c) => `${c.isCoin ? "coin" : "bill"}:${c.amount}`).join(" "),
        ]
          .map(escape)
          .join(','),
      )
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `transactions-${ctx.record.label.replace(/[^\w-]+/g, '_')}-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
    setExporting(undefined)
  }

  const totalPages = state.kind === 'ok' ? Math.max(1, Math.ceil(state.totalCount / PAGE_SIZE)) : 1

  return (
    <>
      <div className="row" style={{ gap: 14, flexWrap: 'wrap', marginBottom: 18 }}>
        <h2 className="section-title" style={{ margin: 0, flex: 1 }}>
          {t.title}
        </h2>
        <button type="button" className="btn" disabled={exporting !== undefined} onClick={() => void exportCsv()}>
          {exporting ?? t.export.exportCsv}
        </button>
      </div>

      <DashboardCharts ctx={ctx} currency={currency} />

      <div className="card" style={{ padding: '14px 16px', display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div className="stack" style={{ gap: 5 }}>
          <label className="field-label" htmlFor="txn-path" style={{ margin: 0, fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--faint)' }}>
            {t.filters.path}
          </label>
          <select id="txn-path" className="input" value={path} onChange={(e) => setPath(e.target.value as TransactionPath | '')}>
            <option value="">{t.filters.allPaths}</option>
            <option value="ON_CHAIN">{t.onChain}</option>
            <option value="LIGHTNING">{t.lightning}</option>
          </select>
        </div>
        <div className="stack" style={{ gap: 5 }}>
          <label className="field-label" htmlFor="txn-range" style={{ margin: 0, fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--faint)' }}>
            {t.filters.dateRange}
          </label>
          <select id="txn-range" className="input" value={range} onChange={(e) => setRange(e.target.value as DateRange)}>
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
              <label className="field-label" htmlFor="txn-from" style={{ margin: 0, fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--faint)' }}>
                {t.filters.from}
              </label>
              <input id="txn-from" className="input" type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} />
            </div>
            <div className="stack" style={{ gap: 5 }}>
              <label className="field-label" htmlFor="txn-to" style={{ margin: 0, fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--faint)' }}>
                {t.filters.to}
              </label>
              <input id="txn-to" className="input" type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} />
            </div>
          </>
        )}
        <div className="stack" style={{ gap: 5 }}>
          <label className="field-label" htmlFor="txn-status" style={{ margin: 0, fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--faint)' }}>
            {t.filters.status}
          </label>
          <select id="txn-status" className="input" value={status} onChange={(e) => setStatus(e.target.value as TransactionStatus | '')}>
            <option value="">{t.filters.allStatuses}</option>
            {(Object.keys(t.statusLabels) as TransactionStatus[]).map((value) => (
              <option key={value} value={value}>
                {t.statusLabels[value]}
              </option>
            ))}
          </select>
        </div>
        {state.kind === 'ok' && (
          <div className="faint" style={{ marginLeft: 'auto', paddingBottom: 9 }}>
            {t.filters.matchCount(state.totalCount)}
          </div>
        )}
      </div>

      {state.kind === 'loading' && <LoadingNotice what={t.loadingWhat} />}
      {state.kind === 'no-response' && <NoResponseNotice onRetry={() => load(page)} />}
      {state.kind === 'error' && <ErrorNotice message={state.message} onRetry={() => load(page)} />}

      {state.kind === 'ok' && (
        <>
          <div className="table-wrap txn-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t.table.date}</th>
                  <th>{t.table.id}</th>
                  <th>{t.table.path}</th>
                  <th className="num">{t.table.cashIn}</th>
                  <th className="num">{t.table.btcOut}</th>
                  <th className="num">{t.table.commission}</th>
                  <th>{t.table.status}</th>
                  <th className="num">{t.table.balanceAfter}</th>
                </tr>
              </thead>
              <tbody>
                {state.items.map((r) => (
                  <Fragment key={r.id}>
                    <tr className="clickable" onClick={() => setExpandedId(expandedId === r.id ? undefined : r.id)}>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {new Date(r.timestamp).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                        <div className="faint" style={{ fontSize: 10.5 }}>
                          {new Date(r.timestamp).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </td>
                      <td className="mono" style={{ fontSize: 11, color: 'var(--faint)' }}>TX-{String(r.id).padStart(6, '0')}</td>
                      <td>
                        <Pill tone={pathTone(r.path)}>{pathLabel(r.path)}</Pill>
                      </td>
                      <td className="num" style={{ fontWeight: 700 }}>{money(r.fiatAmount, r.currency)}</td>
                      <td className="num">{r.satsAmount == null ? t.dash : `${formatSats(r.satsAmount)} sats`}</td>
                      <td className="num" style={{ color: 'var(--muted)' }}>
                        {r.commissionRate == null
                          ? t.dash
                          : `${r.commissionRate}% (${money((r.fiatAmount * r.commissionRate) / 100, r.currency)})`}
                      </td>
                      <td>
                        <Pill tone={STATUS_TONES[r.status] ?? "neutral"}>{t.statusLabels[r.status] ?? r.status ?? t.dash}</Pill>
                      </td>
                      <td className="num" style={{ color: 'var(--muted)' }}>
                        {r.balanceAfterSats == null ? t.dash : `${formatSats(r.balanceAfterSats)} sats`}
                      </td>
                    </tr>
                    {expandedId === r.id && (
                      <tr>
                        <td colSpan={8} style={{ background: 'var(--bg-subtle)' }}>
                          <TxnDetail record={r} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
                {state.items.length === 0 && (
                  <tr>
                    <td colSpan={8} className="muted" style={{ textAlign: 'center', padding: 24 }}>
                      {t.table.noMatches}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="txn-cards" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {state.items.map((r) => (
              <div key={r.id} className="card" style={{ margin: 0, padding: '14px 16px' }} onClick={() => setExpandedId(expandedId === r.id ? undefined : r.id)}>
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 9 }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700 }}>
                      {new Date(r.timestamp).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                    </div>
                    <div className="faint" style={{ fontSize: 11 }}>
                      {new Date(r.timestamp).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })} · TX-
                      {String(r.id).padStart(6, '0')}
                    </div>
                  </div>
                  <Pill tone={STATUS_TONES[r.status] ?? "neutral"}>{t.statusLabels[r.status] ?? r.status ?? t.dash}</Pill>
                </div>
                <div className="row" style={{ gap: 8, marginBottom: 9 }}>
                  <Pill tone={pathTone(r.path)}>{pathLabel(r.path)}</Pill>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5, fontSize: 12 }}>
                  <div>
                    <span className="faint">{t.card.cash}</span>
                    <strong>{money(r.fiatAmount, r.currency)}</strong>
                  </div>
                  <div>
                    <span className="faint">{t.card.btc}</span>
                    <strong>{r.satsAmount == null ? t.dash : formatSats(r.satsAmount)}</strong>
                  </div>
                  <div>
                    <span className="faint">{t.card.commission}</span>
                    {r.commissionRate == null ? t.dash : `${r.commissionRate}%`}
                  </div>
                  <div>
                    <span className="faint">{t.card.balance}</span>
                    {r.balanceAfterSats == null ? t.dash : formatSats(r.balanceAfterSats)}
                  </div>
                </div>
                {expandedId === r.id && <TxnDetail record={r} />}
              </div>
            ))}
          </div>

          <div className="row" style={{ justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
            <div className="faint">
              {state.totalCount === 0
                ? t.pagination.zeroTransactions
                : t.pagination.range(state.page * PAGE_SIZE + 1, state.page * PAGE_SIZE + state.items.length, state.totalCount)}
            </div>
            <div className="row" style={{ gap: 5 }}>
              <button
                type="button"
                className="page-btn"
                disabled={state.page === 0}
                onClick={() => {
                  setPage(state.page - 1)
                  load(state.page - 1)
                }}
              >
                {t.pagination.prev}
              </button>
              <span className="page-btn active">{state.page + 1}</span>
              <button
                type="button"
                className="page-btn"
                disabled={state.page + 1 >= totalPages}
                onClick={() => {
                  setPage(state.page + 1)
                  load(state.page + 1)
                }}
              >
                {t.pagination.next}
              </button>
            </div>
          </div>
          <p className="faint" style={{ margin: '12px 0 0', fontSize: 11.5 }}>
            {t.footerNote}
          </p>
        </>
      )}
    </>
  )
}

function TxnDetail({ record: r }: { record: PurchaseRecord }) {
  const t = useT(dict)
  const isAbandoned = r.status === 'ABANDONED'
  const bills = (r.cashInsertion ?? []).filter((c) => !c.isCoin).map((c) => money(c.amount, r.currency))
  const coins = (r.cashInsertion ?? []).filter((c) => c.isCoin).map((c) => money(c.amount, r.currency))
  const hasPath = r.path != null
  const pathName = r.path === 'ON_CHAIN' ? t.onChain : r.path === 'LIGHTNING' ? t.lightning : t.dash

  return (
    // Row-click also toggles the expanded detail closed -- swallow clicks originating inside it
    // (links, the eventual "view on explorer" target) so they don't collapse the panel they're in.
    <div style={{ padding: '10px 2px', fontSize: 12.5 }} onClick={(e) => e.stopPropagation()}>
      {isAbandoned && <div className="notice-warn">{t.detail.abandonedNote(money(r.fiatAmount, r.currency))}</div>}
      {!isAbandoned && r.errorMessage && <div className="notice-danger">{r.errorMessage}</div>}

      <h4 className="card-heading" style={{ marginTop: 0 }}>{t.detail.cashInsertedHeading}</h4>
      <div className="fact-row">
        <div className="fact-label" style={{ width: 150 }}>{t.detail.bills}</div>
        <div>{bills.length === 0 ? t.dash : bills.join(' + ')}</div>
      </div>
      <div className="fact-row">
        <div className="fact-label" style={{ width: 150 }}>{t.detail.coins}</div>
        <div>{coins.length === 0 ? t.dash : coins.join(' + ')}</div>
      </div>
      <div className="fact-row">
        <div className="fact-label" style={{ width: 150 }}>{t.detail.totalCash}</div>
        <div style={{ fontWeight: 700 }}>{money(r.fiatAmount, r.currency)}</div>
      </div>
      <div className="fact-row">
        <div className="fact-label" style={{ width: 150 }}>{t.detail.machineFee}</div>
        <div>
          ({r.commissionRate}%) {money(r.machineFeeFiat, r.currency)}
        </div>
      </div>
      <div className="fact-row">
        <div className="fact-label" style={{ width: 150 }}>{t.detail.purchaseAmountCash}</div>
        <div style={{ fontWeight: 700 }}>{money(r.amountToSendFiat, r.currency)}</div>
      </div>

      {hasPath && (
        <>
          <h4 className="card-heading">{t.detail.bitcoinPayoutHeading}</h4>
          <div className="fact-row">
            <div className="fact-label" style={{ width: 150 }}>{t.detail.purchaseAmountSats}</div>
            <div style={{ fontWeight: 700 }}>{r.satsAmount == null ? t.dash : `${formatSats(r.satsAmount)} sats`}</div>
          </div>
          <div className="fact-row">
            <div className="fact-label" style={{ width: 150 }}>{t.detail.miningFee}</div>
            <div>{r.feeSats == null ? t.dash : `${formatSats(r.feeSats)} sats`}</div>
          </div>
          <div className="fact-row">
            <div className="fact-label" style={{ width: 150 }}>{t.detail.userReceives}</div>
            <div>{r.userReceivesSats == null ? t.dash : `${formatSats(r.userReceivesSats)} sats`}</div>
          </div>
          {r.actualSatsAmount != null && (
            <div className="fact-row">
              <div className="fact-label" style={{ width: 150 }}>{t.detail.actuallySent}</div>
              <div>
                {formatSats(r.actualSatsAmount)} sats
                {r.satsAmount != null && r.actualSatsAmount !== r.satsAmount && (
                  <span className={r.actualSatsAmount < r.satsAmount ? 'error-text' : 'faint'} style={{ marginLeft: 6 }}>
                    {t.detail.targetWas(
                      formatSats(r.satsAmount),
                      formatSats(Math.abs(r.actualSatsAmount - r.satsAmount)),
                      r.actualSatsAmount < r.satsAmount ? t.detail.short : t.detail.over,
                    )}
                  </span>
                )}
              </div>
            </div>
          )}
          <div className="fact-row">
            <div className="fact-label" style={{ width: 150 }}>{t.detail.btcPrice}</div>
            <div>{r.btcPriceFiat == null ? t.dash : t.detail.btcPriceValue(money(r.btcPriceFiat, r.currency, 0))}</div>
          </div>
          <div className="fact-row">
            <div className="fact-label" style={{ width: 150 }}>{t.detail.remainingBalance(pathName)}</div>
            <div>{r.balanceAfterSats == null ? t.dash : `${formatSats(r.balanceAfterSats)} sats`}</div>
          </div>
          {r.fulfilledAtMs != null && (
            <div className="fact-row">
              <div className="fact-label" style={{ width: 150 }}>{t.detail.timeToFulfillment}</div>
              <div>{formatFulfillmentDuration(r.fulfilledAtMs - r.timestamp)}</div>
            </div>
          )}

          <h4 className="card-heading">{t.detail.qrCodeHeading}</h4>
          <div className="mono-box" style={{ wordBreak: 'break-all', marginBottom: 14 }}>{r.destination ?? t.dash}</div>

          {r.paymentReference != null && (
            <>
              <h4 className="card-heading" style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
                <span>{r.path === 'ON_CHAIN' ? t.detail.onchainTxId : t.detail.lightningPaymentId}</span>
                {r.path === 'ON_CHAIN' && (
                  <a
                    href={`https://mempool.space/tx/${r.paymentReference}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ fontWeight: 600, textTransform: 'none', letterSpacing: 0 }}
                  >
                    {t.detail.viewOnMempool} ↗
                  </a>
                )}
              </h4>
              <div className="mono-box" style={{ wordBreak: 'break-all' }}>{r.paymentReference}</div>
            </>
          )}
        </>
      )}
    </div>
  )
}

type ChartsState =
  | { kind: 'loading' }
  | { kind: 'ok'; data: DashboardTransactionMetrics }
  | { kind: 'unavailable' }

function DashboardCharts({ ctx, currency }: { ctx: KioskCtx; currency: string }) {
  const [state, setState] = useState<ChartsState>({ kind: 'loading' })
  const loadedRef = useRef(false)
  const t = useT(dict)

  useEffect(() => {
    if (loadedRef.current || !ctx.supports('transactions.dashboard')) {
      if (!ctx.supports('transactions.dashboard')) setState({ kind: 'unavailable' })
      return
    }
    loadedRef.current = true
    void sendCommand('transactions.dashboard', undefined, {
      signer: ctx.signer,
      kioskPubkeyHex: ctx.pubkeyHex,
      relays: ctx.relays,
    }).then((result) => {
      setState(result.kind === 'ok' ? { kind: 'ok', data: result.result } : { kind: 'unavailable' })
    })
  }, [ctx])

  if (state.kind === 'unavailable') return null
  if (state.kind === 'loading') {
    return (
      <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span className="dot dot-gray dot-pulse" />
        <span className="muted">{t.charts.loading}</span>
      </div>
    )
  }

  const volumeByDay = state.data.volumeByDay ?? []
  const feeSeries = state.data.feeSeries ?? []
  const dayTotal = (d: (typeof volumeByDay)[number]) => (d.onchainFiat ?? 0) + (d.lightningFiat ?? 0)
  const weekTotal = volumeByDay.reduce((sum, d) => sum + dayTotal(d), 0)
  const maxDay = Math.max(1, ...volumeByDay.map(dayTotal))
  const feeTotal = feeSeries.length > 0 ? (feeSeries[feeSeries.length - 1].cumulativeFeeFiat ?? 0) : 0
  const feeMax = Math.max(1, ...feeSeries.map((f) => f.cumulativeFeeFiat ?? 0))
  const dayLabel = (epochDay: number) =>
    new Date(epochDay * 86_400_000).toLocaleDateString(undefined, { weekday: 'short' })

  // Cumulative fee series -> SVG polyline in the design's 300x110 viewBox.
  const points = feeSeries.map((f, i) => {
    const x = feeSeries.length <= 1 ? 300 : (i / (feeSeries.length - 1)) * 300
    const y = 110 - 6 - ((f.cumulativeFeeFiat ?? 0) / feeMax) * 98
    return `${Math.round(x * 10) / 10},${Math.round(y * 10) / 10}`
  })
  const linePath = points.length > 0 ? `M${points.join(' L')}` : ''
  const areaPath = points.length > 0 ? `${linePath} L300,110 L0,110 Z` : ''

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14, marginBottom: 14 }}>
      <div className="card" style={{ margin: 0 }}>
        <div className="row" style={{ justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 2 }}>
          <h3 className="card-heading" style={{ margin: 0 }}>{t.charts.volumeHeading}</h3>
          <div className="legend">
            <span>
              <span className="legend-swatch" style={{ background: 'var(--blue)' }} />
              {t.onChain}
            </span>
            <span>
              <span className="legend-swatch" style={{ background: 'var(--orange)' }} />
              {t.lightning}
            </span>
          </div>
        </div>
        <div className="faint" style={{ marginBottom: 14 }}>
          {t.charts.weekTotal(currency, weekTotal.toLocaleString('en-US'))}
        </div>
        <div className="bar-chart">
          {volumeByDay.map((d) => (
            <div key={d.dateEpochDay} className="bar-col">
              <div className="bar-col-total">{dayTotal(d).toLocaleString('en-US')}</div>
              <div className="bar-col-bar">
                <div style={{ height: `${((d.lightningFiat ?? 0) / maxDay) * 100}%`, background: 'var(--orange)' }} />
                <div style={{ height: `${((d.onchainFiat ?? 0) / maxDay) * 100}%`, background: 'var(--blue)' }} />
              </div>
              <div className="bar-col-day">{dayLabel(d.dateEpochDay)}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="card" style={{ margin: 0 }}>
        <h3 className="card-heading" style={{ marginBottom: 2 }}>{t.charts.feesHeading}</h3>
        <div style={{ fontSize: 24, fontWeight: 700, margin: '8px 0 0' }}>
          {currency} {feeTotal.toLocaleString('en-US')}
        </div>
        <div className="faint" style={{ marginBottom: 10 }}>
          {t.charts.avgPerDay(currency, (feeTotal / Math.max(1, feeSeries.length)).toLocaleString('en-US', { maximumFractionDigits: 1 }))}
        </div>
        <svg viewBox="0 0 300 110" style={{ width: '100%', height: 130, display: 'block' }} preserveAspectRatio="none" role="img" aria-label={t.charts.cumulativeFeesAria}>
          <defs>
            <linearGradient id="k1fee" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#5576FF" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#5576FF" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={areaPath} fill="url(#k1fee)" />
          <path d={linePath} fill="none" stroke="#5576FF" strokeWidth="2.5" />
        </svg>
        <div className="row" style={{ justifyContent: 'space-between', fontSize: 10, color: 'var(--faint)', marginTop: 4 }}>
          <span>{t.charts.daysAgo30}</span>
          <span>{t.charts.today}</span>
        </div>
      </div>
    </div>
  )
}
