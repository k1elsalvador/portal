import { useState } from 'react'
import { useCommandQueue } from '../../app/commandQueue'
import { sendCommand } from '../../lib/commands'
import type { MediaFileInfo } from '../../lib/protocol'
import { Pill } from '../../components/kit'
import { formatBytes, formatDuration } from '../../lib/format'
import { NotSupportedNotice, TabLoad, type KioskCtx } from './shared'
import { useKioskLoad } from './useKioskLoad'
import { useT } from '../../lib/i18n/LocaleContext'
import dict from '../../lib/i18n/dict/kioskMedia'

export function MediaTab({ ctx }: { ctx: KioskCtx }) {
  const t = useT(dict)
  if (!ctx.supports('media.list')) return <NotSupportedNotice feature={t.featureName} />
  return <MediaTabInner ctx={ctx} />
}

function MediaTabInner({ ctx }: { ctx: KioskCtx }) {
  const { state, reload } = useKioskLoad(() =>
    sendCommand('media.list', undefined, { signer: ctx.signer, kioskPubkeyHex: ctx.pubkeyHex, relays: ctx.relays }),
  )
  const t = useT(dict)

  return (
    <>
      <h2 className="section-title">{t.title}</h2>
      {ctx.supports('media.addFromUrl') && <AddVideoCard ctx={ctx} onAdded={reload} />}
      <TabLoad state={state} reload={reload}>
        {(data) => <LibraryCard ctx={ctx} files={data.files ?? []} reload={reload} />}
      </TabLoad>
    </>
  )
}

function AddVideoCard({ ctx, onAdded }: { ctx: KioskCtx; onAdded: () => void }) {
  const { trackDeferred } = useCommandQueue()
  const [url, setUrl] = useState('')
  const [filename, setFilename] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ tone: 'ok' | 'queued' | 'muted' | 'error'; text: string }>()
  const t = useT(dict)

  async function submit() {
    setBusy(true)
    setMessage(undefined)
    let queueHandle: ReturnType<typeof trackDeferred> | undefined
    const result = await sendCommand(
      'media.addFromUrl',
      { url: url.trim(), filename: filename.trim() },
      { signer: ctx.signer, kioskPubkeyHex: ctx.pubkeyHex, relays: ctx.relays },
      {
        onDeferred: () => {
          queueHandle = trackDeferred(t.addVideo.trackLabel)
          setMessage({
            tone: 'queued',
            text: t.addVideo.queuedText,
          })
        },
      },
    )
    setBusy(false)
    if (result.kind === 'ok') {
      queueHandle?.succeeded()
      setMessage({ tone: 'ok', text: t.addVideo.downloading })
      setUrl('')
      setFilename('')
      onAdded()
    } else if (result.kind === 'timeout') {
      setMessage({
        tone: 'muted',
        text: t.addVideo.noAnswerNothingQueued,
      })
    } else {
      queueHandle?.failed(result.error)
      setMessage({ tone: 'error', text: t.rejected(result.error) })
    }
  }

  return (
    <div className="card">
      <h3 className="card-heading" style={{ marginBottom: 6 }}>
        {t.addVideo.heading}
      </h3>
      <p className="muted" style={{ margin: '0 0 14px', fontSize: 12.5, lineHeight: 1.55, maxWidth: 620 }}>
        {t.addVideo.subtext}
      </p>
      <div className="form-row">
        <label htmlFor="media-url" style={{ width: 110 }}>{t.addVideo.videoUrlLabel}</label>
        <input
          id="media-url"
          className="input mono"
          placeholder={t.addVideo.urlPlaceholder}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          style={{ flex: 1, minWidth: 220, maxWidth: 420 }}
        />
      </div>
      <div className="form-row" style={{ marginBottom: 14 }}>
        <label htmlFor="media-filename" style={{ width: 110 }}>{t.addVideo.saveAsLabel}</label>
        <input
          id="media-filename"
          className="input"
          placeholder={t.addVideo.filenamePlaceholder}
          value={filename}
          onChange={(e) => setFilename(e.target.value)}
          style={{ width: 260 }}
        />
      </div>
      <button
        type="button"
        className="btn-primary"
        disabled={busy || !url.trim() || !filename.trim()}
        onClick={() => void submit()}
      >
        {busy ? t.addVideo.sending : t.addVideo.askToDownload}
      </button>
      {message && (
        <p
          className={
            message.tone === 'ok' ? 'ok-text' : message.tone === 'error' ? 'error-text' : 'muted'
          }
          style={{ margin: '12px 0 0' }}
        >
          {message.tone === 'queued' ? <span className="notice-queued">{message.text}</span> : message.text}
        </p>
      )}
    </div>
  )
}

function LibraryCard({ ctx, files, reload }: { ctx: KioskCtx; files: MediaFileInfo[]; reload: () => void }) {
  const { trackDeferred } = useCommandQueue()
  const [busyName, setBusyName] = useState<string>()
  const [rowMessage, setRowMessage] = useState<{ name: string; tone: 'queued' | 'muted' | 'error'; text: string }>()
  const t = useT(dict)

  const canToggle = ctx.supports('media.setEnabled')
  const canDelete = ctx.supports('media.delete')

  async function toggle(file: MediaFileInfo) {
    const label = file.enabled ? t.library.disableVideo : t.library.enableVideo
    setBusyName(file.name)
    setRowMessage(undefined)
    let queueHandle: ReturnType<typeof trackDeferred> | undefined
    const result = await sendCommand(
      'media.setEnabled',
      { name: file.name, enabled: !file.enabled },
      { signer: ctx.signer, kioskPubkeyHex: ctx.pubkeyHex, relays: ctx.relays },
      {
        onDeferred: () => {
          queueHandle = trackDeferred(label)
          setRowMessage({ name: file.name, tone: 'queued', text: t.library.queuedApplies })
        },
      },
    )
    setBusyName(undefined)
    if (result.kind === 'ok') {
      queueHandle?.succeeded()
      reload()
    } else if (result.kind === 'timeout') {
      setRowMessage({ name: file.name, tone: 'muted', text: t.noAnswer })
    } else {
      queueHandle?.failed(result.error)
      setRowMessage({ name: file.name, tone: 'error', text: t.rejected(result.error) })
    }
  }

  async function remove(file: MediaFileInfo) {
    if (!window.confirm(t.library.confirmDelete(file.name))) return
    setBusyName(file.name)
    setRowMessage(undefined)
    let queueHandle: ReturnType<typeof trackDeferred> | undefined
    const result = await sendCommand(
      'media.delete',
      { name: file.name },
      { signer: ctx.signer, kioskPubkeyHex: ctx.pubkeyHex, relays: ctx.relays },
      {
        onDeferred: () => {
          queueHandle = trackDeferred(t.library.deleteVideo)
          setRowMessage({ name: file.name, tone: 'queued', text: t.library.queuedApplies })
        },
      },
    )
    setBusyName(undefined)
    if (result.kind === 'ok') {
      queueHandle?.succeeded()
      reload()
    } else if (result.kind === 'timeout') {
      setRowMessage({ name: file.name, tone: 'muted', text: t.noAnswer })
    } else {
      queueHandle?.failed(result.error)
      setRowMessage({ name: file.name, tone: 'error', text: t.rejected(result.error) })
    }
  }

  return (
    <div className="card">
      <h3 className="card-heading" style={{ marginBottom: 6 }}>
        {t.library.heading}
      </h3>
      <p className="card-subtext" style={{ margin: '0 0 14px' }}>
        {t.library.subtext}
      </p>
      {files.length === 0 && <p className="muted" style={{ margin: 0 }}>{t.library.empty}</p>}
      {files.map((file) => (
        <div key={file.name}>
          <div
            className="row"
            style={{ gap: 12, flexWrap: 'wrap', padding: '10px 0', borderBottom: '1px solid var(--border-hairline)', fontSize: 13 }}
          >
            <div style={{ minWidth: 200, flex: 1 }}>
              <strong>{file.name}</strong>{' '}
              {file.lastPlayed && (
                <span style={{ color: 'var(--blue)', fontSize: 11, fontWeight: 600 }}>{t.library.lastPlayed}</span>
              )}
              <div className="faint" style={{ fontSize: 11.5, marginTop: 2 }}>
                {formatBytes(file.sizeBytes ?? 0)}
                {file.durationMs != null && ` · ${formatDuration(file.durationMs)}`}
              </div>
            </div>
            <Pill tone={file.enabled ? 'ok' : 'neutral'}>{file.enabled ? t.library.enabled : t.library.disabled}</Pill>
            {canToggle && (
              <button
                type="button"
                className="btn"
                style={{ padding: '7px 13px', fontSize: 12 }}
                disabled={busyName === file.name}
                onClick={() => void toggle(file)}
              >
                {file.enabled ? t.library.disable : t.library.enable}
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                className="btn-danger"
                style={{ padding: '7px 13px' }}
                disabled={busyName === file.name}
                onClick={() => void remove(file)}
              >
                {t.library.delete}
              </button>
            )}
          </div>
          {rowMessage?.name === file.name && (
            <p
              className={rowMessage.tone === 'error' ? 'error-text' : 'muted'}
              style={{ margin: '8px 0' }}
            >
              {rowMessage.tone === 'queued' ? (
                <span className="notice-queued">{rowMessage.text}</span>
              ) : (
                rowMessage.text
              )}
            </p>
          )}
        </div>
      ))}
    </div>
  )
}
