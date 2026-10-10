import { useCallback, useEffect, useState } from 'react'
import { sendCommand } from '../../lib/commands'
import type { CrashEntryDto, LogcatTailDto } from '../../lib/protocol'
import { NotSupportedNotice, type KioskCtx } from './shared'
import { useKioskLoad, type LoadState } from './useKioskLoad'
import { useT } from '../../lib/i18n/LocaleContext'
import dict from '../../lib/i18n/dict/kioskDiagnostics'

const LINE_COUNT_OPTIONS = [100, 200, 500]

/**
 * Not gated in the sidebar (like Overview) since the two methods here are independently
 * optional -- a kiosk might have one but not the other. Each card below self-gates on its own
 * `supports()` check instead, matching Volume's card-within-ConfigTab pattern.
 */
export function DiagnosticsTab({ ctx }: { ctx: KioskCtx }) {
  const hasLogcat = ctx.supports('diagnostics.logcat')
  const hasCrashes = ctx.supports('diagnostics.crashes')
  const t = useT(dict)

  return (
    <>
      <h2 className="section-title">{t.title}</h2>
      {!hasLogcat && !hasCrashes && <NotSupportedNotice feature={t.featureName} />}
      {hasLogcat && <LogcatCard ctx={ctx} />}
      {hasCrashes && <CrashesCard ctx={ctx} />}
    </>
  )
}

function LogcatCard({ ctx }: { ctx: KioskCtx }) {
  const [lineCount, setLineCount] = useState(200)
  const [state, setState] = useState<LoadState<LogcatTailDto>>({ kind: 'loading' })
  const t = useT(dict)

  const load = useCallback(
    (n: number) => {
      setState({ kind: 'loading' })
      void sendCommand('diagnostics.logcat', { lines: n }, { signer: ctx.signer, kioskPubkeyHex: ctx.pubkeyHex, relays: ctx.relays }).then(
        (result) => {
          if (result.kind === 'ok') setState({ kind: 'ok', data: result.result })
          else if (result.kind === 'timeout') setState({ kind: 'no-response' })
          else setState({ kind: 'error', message: result.error })
        },
      )
    },
    [ctx.signer, ctx.pubkeyHex, ctx.relays],
  )

  // Re-fetches whenever the line count changes, not just on mount -- same "filter drives reload"
  // pattern as Transactions' path/status/date filters.
  useEffect(() => {
    load(lineCount)
  }, [load, lineCount])

  return (
    <div className="card">
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 6 }}>
        <h3 className="card-heading" style={{ margin: 0 }}>{t.logcat.heading}</h3>
        <div className="row" style={{ gap: 8 }}>
          <select
            className="input"
            style={{ padding: '5px 10px', fontSize: 12 }}
            value={lineCount}
            onChange={(e) => setLineCount(Number(e.target.value))}
            aria-label={t.logcat.linesToFetch}
          >
            {LINE_COUNT_OPTIONS.map((n) => (
              <option key={n} value={n}>{t.logcat.lineCount(n)}</option>
            ))}
          </select>
          <button type="button" className="btn" style={{ padding: '5px 12px', fontSize: 11.5 }} onClick={() => load(lineCount)}>
            {t.refresh}
          </button>
        </div>
      </div>
      <p className="card-subtext" style={{ margin: '0 0 14px' }}>
        {t.logcat.subtext}
      </p>
      {state.kind === 'loading' && <p className="muted" style={{ margin: 0 }}>{t.logcat.fetching}</p>}
      {state.kind === 'no-response' && (
        <p className="muted" style={{ margin: 0 }}>
          {t.logcat.noAnswer}{' '}
          <button type="button" className="btn" style={{ padding: '5px 12px', fontSize: 11.5 }} onClick={() => load(lineCount)}>
            {t.askAgain}
          </button>
        </p>
      )}
      {state.kind === 'error' && <p className="error-text" style={{ margin: 0 }}>{t.errorAnswered(state.message)}</p>}
      {state.kind === 'ok' && (
        <>
          {state.data.truncated && (
            <p className="faint" style={{ margin: '0 0 8px', fontSize: 11.5 }}>
              {t.logcat.truncated}
            </p>
          )}
          <pre className="serial-log">{state.data.lines.length === 0 ? t.logIsEmpty : state.data.lines.join('\n')}</pre>
        </>
      )}
    </div>
  )
}

function CrashesCard({ ctx }: { ctx: KioskCtx }) {
  const { state, reload } = useKioskLoad(() =>
    sendCommand('diagnostics.crashes', undefined, { signer: ctx.signer, kioskPubkeyHex: ctx.pubkeyHex, relays: ctx.relays }),
  )
  const [expandedIndex, setExpandedIndex] = useState<number>()
  const t = useT(dict)

  return (
    <div className="card">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
        <h3 className="card-heading" style={{ margin: 0 }}>{t.crashes.heading}</h3>
        <button type="button" className="btn" style={{ padding: '5px 12px', fontSize: 11.5 }} onClick={reload}>
          {t.refresh}
        </button>
      </div>
      <p className="card-subtext" style={{ margin: '0 0 14px' }}>
        {t.crashes.subtext}
      </p>
      {state.kind === 'loading' && <p className="muted" style={{ margin: 0 }}>{t.crashes.fetching}</p>}
      {state.kind === 'no-response' && (
        <p className="muted" style={{ margin: 0 }}>
          {t.crashes.noAnswer}{' '}
          <button type="button" className="btn" style={{ padding: '5px 12px', fontSize: 11.5 }} onClick={reload}>
            {t.askAgain}
          </button>
        </p>
      )}
      {state.kind === 'error' && <p className="error-text" style={{ margin: 0 }}>{t.errorAnswered(state.message)}</p>}
      {state.kind === 'ok' && (
        <>
          {state.data.crashes.length === 0 && <p className="muted" style={{ margin: 0 }}>{t.crashes.none}</p>}
          {state.data.crashes.map((crash, index) => (
            <CrashRow
              key={`${crash.timestampMs}-${index}`}
              crash={crash}
              expanded={expandedIndex === index}
              onToggle={() => setExpandedIndex(expandedIndex === index ? undefined : index)}
            />
          ))}
        </>
      )}
    </div>
  )
}

function CrashRow({ crash, expanded, onToggle }: { crash: CrashEntryDto; expanded: boolean; onToggle: () => void }) {
  const t = useT(dict)
  return (
    <div style={{ borderBottom: '1px solid var(--border-hairline)' }}>
      <div
        className="row"
        style={{ gap: 12, padding: '10px 0', cursor: 'pointer' }}
        onClick={onToggle}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="mono" style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--red-text)', wordBreak: 'break-all' }}>
            {crash.exception}
          </div>
          <div className="faint" style={{ fontSize: 11, marginTop: 2 }}>
            {t.crashes.meta(crash.timestamp, crash.appVersionName, crash.thread)}
          </div>
        </div>
        <span className="faint" style={{ fontSize: 11 }}>{expanded ? '▴' : '▾'}</span>
      </div>
      {expanded && (
        <div style={{ padding: '0 0 14px' }}>
          {crash.message && <p style={{ margin: '0 0 8px', fontSize: 12.5 }}>{crash.message}</p>}
          <pre className="serial-log" style={{ height: 'auto', maxHeight: 280 }}>{crash.stackTrace}</pre>
        </div>
      )}
    </div>
  )
}
