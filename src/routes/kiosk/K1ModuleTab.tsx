import { useState } from 'react'
import { useCommandQueue } from '../../app/commandQueue'
import { sendCommand } from '../../lib/commands'
import type { K1Command, K1StatusDto } from '../../lib/protocol'
import { Dot } from '../../components/kit'
import { formatAgo } from '../../lib/format'
import { NotSupportedNotice, TabLoad, type KioskCtx } from './shared'
import { useKioskLoad } from './useKioskLoad'
import { useT } from '../../lib/i18n/LocaleContext'
import dict from '../../lib/i18n/dict/kioskK1Module'

export function K1ModuleTab({ ctx }: { ctx: KioskCtx }) {
  const t = useT(dict)
  if (!ctx.supports('k1.status')) return <NotSupportedNotice feature={t.featureName} />
  return <K1ModuleTabInner ctx={ctx} />
}

function K1ModuleTabInner({ ctx }: { ctx: KioskCtx }) {
  const { state, reload } = useKioskLoad(() =>
    sendCommand('k1.status', undefined, { signer: ctx.signer, kioskPubkeyHex: ctx.pubkeyHex, relays: ctx.relays }),
  )
  const t = useT(dict)

  return (
    <>
      <h2 className="section-title">{t.title}</h2>
      <TabLoad state={state} reload={reload}>
        {(status) => (
          <>
            <SerialStatusCard status={status} reload={reload} />
            {ctx.supports('k1.command') && <TogglesCard ctx={ctx} status={status} reload={reload} />}
          </>
        )}
      </TabLoad>
      {ctx.supports('k1.log') && <SerialLogCard ctx={ctx} />}
    </>
  )
}

function SerialStatusCard({ status, reload }: { status: K1StatusDto; reload: () => void }) {
  const t = useT(dict)
  /** K1StatusDto's timeSince* fields are seconds (per the contract schema), formatAgo takes ms.
   *  Nullish check on purpose: omitted-by-serializer fields arrive as undefined, not null. */
  function tileAgo(seconds: number | null | undefined): string {
    return seconds == null ? t.never : formatAgo(seconds * 1000)
  }

  return (
    <div className="card">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 14 }}>
        <h3 className="card-heading" style={{ margin: 0 }}>{t.status.heading}</h3>
        <button type="button" className="btn" style={{ padding: '5px 12px', fontSize: 11.5 }} onClick={reload}>
          {t.refresh}
        </button>
      </div>
      <div className="tile-grid">
        <div className="tile">
          <div className="tile-label">{t.status.connection}</div>
          <div className="tile-value">
            <Dot color={status.connected ? 'green' : 'idle'} />
            {status.connected ? t.connected : t.notConnected}
          </div>
        </div>
        <div className="tile">
          <div className="tile-label">{t.status.lastNonce}</div>
          <div className="tile-value mono">
            {status.lastNonce == null ? t.never : `${status.lastNonce} · ${tileAgo(status.timeSinceLastNonce)}`}
          </div>
        </div>
        <div className="tile">
          <div className="tile-label">{t.status.lastQrScan}</div>
          <div className="tile-value">{tileAgo(status.timeSinceLastQrValue)}</div>
        </div>
        <div className="tile">
          <div className="tile-label">{t.status.lastCoinPulse}</div>
          <div className="tile-value">{tileAgo(status.timeSinceLastCoinPulse)}</div>
        </div>
        <div className="tile">
          <div className="tile-label">{t.status.lastBillPulse}</div>
          <div className="tile-value">{tileAgo(status.timeSinceLastBillPulse)}</div>
        </div>
      </div>
    </div>
  )
}

function useToggles(): { label: string; key: keyof K1StatusDto; on: K1Command; off: K1Command }[] {
  const t = useT(dict)
  return [
    { label: t.toggles.coinAcceptor, key: 'coinEnabled', on: 'CoinOn', off: 'CoinOff' },
    { label: t.toggles.billAcceptor, key: 'billEnabled', on: 'BillOn', off: 'BillOff' },
    { label: t.toggles.qrScanner, key: 'qrEnabled', on: 'QrOn', off: 'QrOff' },
    { label: t.toggles.debugMode, key: 'debugModeEnabled', on: 'DebugOn', off: 'DebugOff' },
  ]
}

function TogglesCard({ ctx, status, reload }: { ctx: KioskCtx; status: K1StatusDto; reload: () => void }) {
  const { trackDeferred } = useCommandQueue()
  const [busyKey, setBusyKey] = useState<string>()
  const [message, setMessage] = useState<{ tone: 'queued' | 'muted' | 'error'; text: string }>()
  const t = useT(dict)
  const toggles = useToggles()

  async function toggle(item: (typeof toggles)[number]) {
    const currentlyOn = Boolean(status[item.key])
    const command = currentlyOn ? item.off : item.on
    setBusyKey(item.key)
    setMessage(undefined)
    let queueHandle: ReturnType<typeof trackDeferred> | undefined
    const result = await sendCommand(
      'k1.command',
      { command },
      { signer: ctx.signer, kioskPubkeyHex: ctx.pubkeyHex, relays: ctx.relays },
      {
        onDeferred: () => {
          queueHandle = trackDeferred(`${item.label} ${currentlyOn ? t.toggles.off : t.toggles.on}`)
          setMessage({ tone: 'queued', text: t.queuedApplies })
        },
      },
    )
    setBusyKey(undefined)
    if (result.kind === 'ok') {
      if (result.result.status === 'SUCCESS') {
        queueHandle?.succeeded()
        reload()
      } else {
        const detail =
          result.result.status === 'NOT_INITIALIZED'
            ? t.toggles.notInitialized
            : t.toggles.ioError
        queueHandle?.failed(detail)
        setMessage({ tone: 'error', text: t.toggles.couldNotApply(detail) })
      }
    } else if (result.kind === 'timeout') {
      setMessage({ tone: 'muted', text: t.noAnswer })
    } else {
      queueHandle?.failed(result.error)
      setMessage({ tone: 'error', text: t.rejected(result.error) })
    }
  }

  return (
    <div className="card">
      <h3 className="card-heading" style={{ marginBottom: 6 }}>
        {t.toggles.heading}
      </h3>
      <p className="card-subtext" style={{ margin: '0 0 14px', maxWidth: 600 }}>
        {t.toggles.subtext}
      </p>
      {toggles.map((item) => {
        const on = Boolean(status[item.key])
        return (
          <div
            key={item.key}
            className="row"
            style={{ gap: 12, padding: '9px 0', borderBottom: '1px solid var(--border-hairline)', fontSize: 13 }}
          >
            <span style={{ width: 150, color: 'var(--text-soft)', fontWeight: 600 }}>{item.label}</span>
            <button
              type="button"
              className={`switch${on ? ' on' : ''}`}
              role="switch"
              aria-checked={on}
              aria-label={item.label}
              disabled={busyKey === item.key}
              onClick={() => void toggle(item)}
            >
              <span className="switch-knob" />
            </button>
            <span style={{ fontSize: 12, fontWeight: 600, color: on ? 'var(--green-text)' : 'var(--faint)' }}>
              {busyKey === item.key ? '…' : on ? t.toggles.onLabel : t.toggles.offLabel}
            </span>
          </div>
        )
      })}
      {message && (
        <p className={message.tone === 'error' ? 'error-text' : 'muted'} style={{ margin: '10px 0 0' }}>
          {message.tone === 'queued' ? <span className="notice-queued">{message.text}</span> : message.text}
        </p>
      )}
    </div>
  )
}

function SerialLogCard({ ctx }: { ctx: KioskCtx }) {
  const { state, reload } = useKioskLoad(() =>
    sendCommand('k1.log', undefined, { signer: ctx.signer, kioskPubkeyHex: ctx.pubkeyHex, relays: ctx.relays }),
  )
  const [clearing, setClearing] = useState(false)
  const [message, setMessage] = useState<string>()
  const t = useT(dict)

  const canClear = ctx.supports('k1.log.clear')

  async function clearLog() {
    setClearing(true)
    setMessage(undefined)
    const result = await sendCommand('k1.log.clear', undefined, {
      signer: ctx.signer,
      kioskPubkeyHex: ctx.pubkeyHex,
      relays: ctx.relays,
    })
    setClearing(false)
    if (result.kind === 'ok') reload()
    else if (result.kind === 'timeout') setMessage(t.noAnswer)
    else setMessage(t.rejected(result.error))
  }

  return (
    <div className="card">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 14 }}>
        <h3 className="card-heading" style={{ margin: 0 }}>
          {t.serialLog.heading} <span className="card-heading-note">{t.serialLog.lastLines}</span>
        </h3>
        <button type="button" className="btn" style={{ padding: '5px 12px', fontSize: 11.5 }} onClick={reload}>
          {t.refresh}
        </button>
      </div>
      {state.kind === 'loading' && <p className="muted" style={{ margin: 0 }}>{t.serialLog.fetching}</p>}
      {state.kind === 'no-response' && (
        <p className="muted" style={{ margin: 0 }}>
          {t.serialLog.noAnswer}{' '}
          <button type="button" className="btn" style={{ padding: '5px 12px', fontSize: 11.5 }} onClick={reload}>
            {t.askAgain}
          </button>
        </p>
      )}
      {state.kind === 'error' && <p className="error-text" style={{ margin: 0 }}>{t.errorAnswered(state.message)}</p>}
      {state.kind === 'ok' && (
        <>
          <pre className="serial-log">{state.data.lines.length === 0 ? t.logIsEmpty : state.data.lines.join('\n')}</pre>
          {canClear && (
            <button type="button" className="btn-danger" disabled={clearing} onClick={() => void clearLog()}>
              {clearing ? t.serialLog.clearing : t.serialLog.clearLog}
            </button>
          )}
          {message && <p className="muted" style={{ margin: '10px 0 0' }}>{message}</p>}
        </>
      )}
    </div>
  )
}
