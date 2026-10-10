import { useState } from 'react'
import { useIdentity } from '../app/IdentityContext'
import { QrCode } from '../components/QrCode'
import { exportLocalIdentity } from '../lib/identity'
import { shortNpub } from '../lib/format'
import { useT } from '../lib/i18n/LocaleContext'
import operatorIdentityDict from '../lib/i18n/dict/operatorIdentity'

export function OperatorIdentityPage() {
  const { state } = useIdentity()
  const t = useT(operatorIdentityDict)
  if (state.status !== 'unlocked') return null

  return (
    <main className="page-narrow">
      <div className="page-narrow-inner" style={{ maxWidth: 520 }}>
        <h1 className="page-title" style={{ textAlign: 'center', marginBottom: 8 }}>
          {t.title}
        </h1>
        <p className="muted" style={{ margin: '0 0 24px', lineHeight: 1.6, textAlign: 'center' }}>
          {t.intro}
        </p>
        <div className="card" style={{ textAlign: 'center', padding: '28px 26px' }}>
          {state.label && <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 14 }}>{state.label}</div>}
          <div style={{ display: 'inline-block', border: '1px solid var(--border)', borderRadius: 8, padding: 10, background: '#fff' }}>
            <QrCode value={state.npub} size={180} />
          </div>
          <div className="mono" style={{ fontSize: 12, wordBreak: 'break-all', margin: '16px 0 6px' }}>{state.npub}</div>
          <p className="faint" style={{ wordBreak: 'break-all', margin: 0, fontSize: 11 }}>{state.pubkeyHex}</p>
        </div>
        <div className="card">
          {state.label && (
            <div className="fact-row">
              <div className="fact-label" style={{ width: 120 }}>{t.nameLabel}</div>
              <div>{state.label}</div>
            </div>
          )}
          <div className="fact-row">
            <div className="fact-label" style={{ width: 120 }}>{t.signingViaLabel}</div>
            <div>{state.source === 'nip07' ? t.signingViaExtension : t.signingViaLocal}</div>
          </div>
          <p className="faint" style={{ margin: '12px 0 0', lineHeight: 1.55 }}>
            {t.keyLocalOnlyNote}
            {state.label && <>{t.labelNotEditableNote}</>}
          </p>
        </div>
        {state.source === 'local' && <ExportBackupCard npub={state.npub} />}
      </div>
    </main>
  )
}

/**
 * Downloads the identity as an encrypted backup file. The blob leaves the browser exactly as it
 * sits in IndexedDB (still passphrase-encrypted); re-entering the passphrase here gates the
 * export and proves the backup would actually be restorable.
 */
function ExportBackupCard({ npub }: { npub: string }) {
  const [open, setOpen] = useState(false)
  const [passphrase, setPassphrase] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | undefined>()
  const [done, setDone] = useState(false)
  const t = useT(operatorIdentityDict)

  async function doExport() {
    setBusy(true)
    setError(undefined)
    setDone(false)
    try {
      const backup = await exportLocalIdentity(passphrase)
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `k1-identity-${shortNpub(npub).replace(/[^\w]+/g, '_')}.json`
      a.click()
      URL.revokeObjectURL(url)
      setPassphrase('')
      setOpen(false)
      setDone(true)
    } catch {
      setError(t.backup.wrongPassphrase)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card">
      <h3 className="card-heading" style={{ marginBottom: 6 }}>{t.backup.heading}</h3>
      <p className="faint" style={{ margin: '0 0 12px', lineHeight: 1.55 }}>
        {t.backup.desc}
      </p>
      {!open ? (
        <button className="btn" type="button" onClick={() => { setOpen(true); setDone(false) }}>
          {t.backup.exportButton}
        </button>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void doExport()
          }}
          className="row"
          style={{ gap: 10, flexWrap: 'wrap' }}
        >
          <input
            className="input"
            type="password"
            placeholder={t.backup.passphrasePlaceholder}
            aria-label={t.backup.passphrasePlaceholder}
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            autoFocus
            style={{ flex: 1, minWidth: 160 }}
          />
          <button className="btn-primary" type="submit" disabled={busy || !passphrase}>
            {busy ? t.backup.checking : t.backup.download}
          </button>
          <button
            className="btn"
            type="button"
            onClick={() => {
              setOpen(false)
              setPassphrase('')
              setError(undefined)
            }}
          >
            {t.backup.cancel}
          </button>
        </form>
      )}
      {error && <p className="error-text" style={{ margin: '10px 0 0' }}>{error}</p>}
      {done && <p className="ok-text" style={{ margin: '10px 0 0' }}>{t.backup.downloaded}</p>}
    </div>
  )
}
