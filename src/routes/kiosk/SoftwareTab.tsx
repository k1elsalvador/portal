import { useEffect, useState } from 'react'
import { useCommandQueue } from '../../app/commandQueue'
import { sendCommand } from '../../lib/commands'
import type { SoftwareInfoDto } from '../../lib/protocol'
import { Dot } from '../../components/kit'
import { formatBytes } from '../../lib/format'
import { NotSupportedNotice, TabLoad, type KioskCtx } from './shared'
import { useKioskLoad } from './useKioskLoad'
import { useT } from '../../lib/i18n/LocaleContext'
import dict from '../../lib/i18n/dict/kioskSoftware'

export function SoftwareTab({ ctx }: { ctx: KioskCtx }) {
  const t = useT(dict)
  if (!ctx.supports('software.get')) return <NotSupportedNotice feature={t.featureName} />
  return <SoftwareTabInner ctx={ctx} />
}

function SoftwareTabInner({ ctx }: { ctx: KioskCtx }) {
  const { state, reload } = useKioskLoad(() =>
    sendCommand('software.get', undefined, { signer: ctx.signer, kioskPubkeyHex: ctx.pubkeyHex, relays: ctx.relays }),
  )
  const t = useT(dict)

  return (
    <>
      <h2 className="section-title">{t.title}</h2>
      <TabLoad state={state} reload={reload}>
        {(info) => (
          <>
            <div className="card" style={{ maxWidth: 640 }}>
              <h3 className="card-heading">{t.current.heading}</h3>
              <div className="fact-row">
                <div className="fact-label" style={{ width: 140 }}>{t.current.version}</div>
                <div>{info.versionName}</div>
              </div>
              <div className="fact-row">
                <div className="fact-label" style={{ width: 140 }}>{t.current.build}</div>
                <div>{info.versionCode}</div>
              </div>
              {info.updateStatus && (
                <div className="fact-row">
                  <div className="fact-label" style={{ width: 140 }}>{t.current.updateStatus}</div>
                  <div>
                    {info.updateStatus}
                    {info.downloadProgress > 0 && info.downloadProgress < 100 && ` · ${info.downloadProgress}%`}
                    {info.downloadSizeBytes > 0 && ` · ${formatBytes(info.downloadSizeBytes)}`}
                  </div>
                </div>
              )}
            </div>
            <UpdatesCard ctx={ctx} info={info} reload={reload} />
          </>
        )}
      </TabLoad>
    </>
  )
}

function UpdatesCard({ ctx, info, reload }: { ctx: KioskCtx; info: SoftwareInfoDto; reload: () => void }) {
  const { trackDeferred } = useCommandQueue()
  const [checking, setChecking] = useState(false)
  const [starting, setStarting] = useState(false)
  const [checked, setChecked] = useState<{ available: boolean; releaseNotes: string }>()
  const [message, setMessage] = useState<{ tone: 'ok' | 'queued' | 'muted' | 'error'; text: string }>()
  const t = useT(dict)

  const available = checked?.available ?? info.updateAvailable
  const releaseNotes = checked?.releaseNotes ?? info.releaseNotes
  const canDownload = ctx.supports('software.download.start')
  const canCheck = ctx.supports('software.check')
  // These are the exact strings the kiosk's own status field uses (the kiosk app's local Configuration page) --
  // there's no separate enum in the protocol, so matching the literal text is the only signal available.
  const downloading = info.updateStatus === 'Downloading update...'
  const readyToInstall = info.updateStatus === 'Update downloaded. Ready to install.'

  // Nothing pushes fresh status to us -- while a download is running, poll so progress
  // keeps moving instead of looking stalled until the operator manually reloads the page.
  useEffect(() => {
    if (!downloading) return
    const interval = setInterval(reload, 5_000)
    return () => clearInterval(interval)
  }, [downloading, reload])

  async function check() {
    setChecking(true)
    setMessage(undefined)
    const result = await sendCommand('software.check', undefined, {
      signer: ctx.signer,
      kioskPubkeyHex: ctx.pubkeyHex,
      relays: ctx.relays,
    })
    setChecking(false)
    if (result.kind === 'ok') {
      setChecked(result.result)
      if (!result.result.available) setMessage({ tone: 'ok', text: t.updates.upToDate })
    } else if (result.kind === 'timeout') {
      setMessage({ tone: 'muted', text: t.noAnswer })
    } else {
      setMessage({ tone: 'error', text: t.errorAnswered(result.error) })
    }
  }

  async function startDownload() {
    setStarting(true)
    setMessage(undefined)
    let queueHandle: ReturnType<typeof trackDeferred> | undefined
    const result = await sendCommand(
      'software.download.start',
      undefined,
      { signer: ctx.signer, kioskPubkeyHex: ctx.pubkeyHex, relays: ctx.relays },
      {
        onDeferred: () => {
          queueHandle = trackDeferred(t.updates.trackLabel)
          setMessage({ tone: 'queued', text: t.updates.queuedText })
        },
      },
    )
    setStarting(false)
    if (result.kind === 'ok') {
      queueHandle?.succeeded()
      setMessage({ tone: 'ok', text: result.result.message || t.updates.startedFallback })
      reload()
    } else if (result.kind === 'timeout') {
      setMessage({ tone: 'muted', text: t.updates.noAnswerNothingStarted })
    } else {
      queueHandle?.failed(result.error)
      setMessage({ tone: 'error', text: t.rejected(result.error) })
    }
  }

  return (
    <div className="card" style={{ maxWidth: 640 }}>
      <h3 className="card-heading" style={{ marginBottom: 12 }}>
        {t.updates.heading}
      </h3>
      <div className="row" style={{ gap: 9, fontSize: 13.5, fontWeight: 700, color: available ? 'var(--green-text)' : 'var(--muted)', marginBottom: 8 }}>
        <Dot color={available ? 'green' : 'idle'} />
        {available ? t.updates.available : t.updates.noUpdateKnown}
      </div>
      {releaseNotes && (
        <p
          className="muted"
          style={{ margin: '0 0 14px', fontSize: 12.5, lineHeight: 1.6, background: 'var(--bg-subtle)', borderRadius: 6, padding: '11px 13px', whiteSpace: 'pre-wrap' }}
        >
          {releaseNotes}
        </p>
      )}
      {downloading ? (
        <p className="muted" style={{ margin: 0 }}>
          {t.updates.downloading}
          {info.downloadProgress > 0 && info.downloadProgress < 100 && ` ${info.downloadProgress}%`}
          {info.downloadSizeBytes > 0 && ` · ${formatBytes(info.downloadSizeBytes)}`}
        </p>
      ) : (
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          {available && canDownload && (
            <button type="button" className="btn-primary" disabled={starting} onClick={() => void startDownload()}>
              {starting ? t.updates.asking : t.updates.downloadOnKiosk}
            </button>
          )}
          {canCheck && (
            <button type="button" className="btn" disabled={checking} onClick={() => void check()}>
              {checking ? t.updates.checking : available ? t.updates.checkAgain : t.updates.checkForUpdates}
            </button>
          )}
        </div>
      )}
      {readyToInstall && <p className="ok-text" style={{ margin: '12px 0 0' }}>{t.updates.readyToInstall}</p>}
      {message && (
        <p
          className={message.tone === 'ok' ? 'ok-text' : message.tone === 'error' ? 'error-text' : 'muted'}
          style={{ margin: '12px 0 0' }}
        >
          {message.tone === 'queued' ? <span className="notice-queued">{message.text}</span> : message.text}
        </p>
      )}
      <p className="faint" style={{ margin: '12px 0 0', lineHeight: 1.55 }}>
        {t.updates.footerNote}
      </p>
    </div>
  )
}
