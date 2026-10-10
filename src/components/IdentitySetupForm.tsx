import { useState } from 'react'
import { useIdentity } from '../app/IdentityContext'
import { shortNpub } from '../lib/format'
import { npubFromHex } from '../lib/identity'
import { assetUrl } from '../lib/assetUrl'
import { useT } from '../lib/i18n/LocaleContext'
import identitySetupDict from '../lib/i18n/dict/identitySetup'

type Mode = 'create' | 'nip07' | 'import' | 'restore'

/**
 * The interactive create/import/connect/unlock UI for the operator's own identity. Used both by
 * OnboardingPage (the app's own entry point) and EnrollPage (a candidate administrator arriving
 * via a kiosk-generated enrollment link may not have an identity set up yet either) -- callers
 * are expected to render their own heading/copy around this.
 */
export function IdentitySetupForm() {
  const { state, hasNip07, unlock, createNew, importNsec, importBackup, connectNip07, forgetLocalIdentity } = useIdentity()
  const [mode, setMode] = useState<Mode>('create')
  const [error, setError] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)
  const t = useT(identitySetupDict)

  const [passphrase, setPassphrase] = useState('')
  const [passphraseConfirm, setPassphraseConfirm] = useState('')
  const [label, setLabel] = useState('')
  const [nsec, setNsec] = useState('')
  const [backupFile, setBackupFile] = useState<File | undefined>()

  async function run(action: () => Promise<void>) {
    setError(undefined)
    setBusy(true)
    try {
      await action()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  if (state.status === 'locked') {
    return (
      <div className="card" style={{ padding: '28px 26px', textAlign: 'center', borderRadius: 10, maxWidth: 400, margin: '0 auto' }}>
        <img src={assetUrl('k1-logo.png')} alt="K1" style={{ width: 44, height: 44, borderRadius: 10, marginBottom: 14 }} />
        <h2 style={{ margin: '0 0 6px', fontSize: 18 }}>{t.locked.welcomeBack}</h2>
        <p className="muted" style={{ margin: '0 0 4px', fontSize: 12.5 }}>
          {t.locked.unlockToContinue}
        </p>
        <div className="mono" style={{ fontSize: 11.5, color: 'var(--faint)', marginBottom: 4 }}>
          {shortNpub(npubFromHex(state.pubkeyHex))}
        </div>
        <p className="faint" style={{ margin: '0 0 18px' }}>{state.label}</p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void run(async () => {
              await unlock(passphrase)
            })
          }}
        >
          <input
            className="input input-block"
            type="password"
            placeholder={t.locked.passphrasePlaceholder}
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            autoFocus
            style={{ textAlign: 'center', marginBottom: 12, fontSize: 13.5 }}
          />
          <button className="btn-primary btn-big" type="submit" disabled={busy || !passphrase}>
            {busy ? t.locked.unlocking : t.locked.unlock}
          </button>
        </form>
        {error && <p className="error-text" style={{ margin: '12px 0 0' }}>{error}</p>}
        <p className="faint" style={{ margin: '14px 0 0', fontSize: 11.5, lineHeight: 1.55 }}>
          {t.locked.keyEncryptedNote}
        </p>
        <button
          className="btn-link-danger"
          type="button"
          style={{ marginTop: 14 }}
          onClick={() => {
            if (confirm(t.locked.confirmForget)) {
              void forgetLocalIdentity()
            }
          }}
        >
          {t.locked.forgetStoredIdentity}
        </button>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: 520, margin: '0 auto' }}>
      <div className="stack" style={{ gap: 10, marginBottom: 18 }}>
        <button
          type="button"
          className={`option-card${mode === 'create' ? ' selected' : ''}`}
          onClick={() => setMode('create')}
        >
          <div className="option-card-title">
            {t.modes.createTitle}{' '}
            <span
              style={{
                fontSize: 11,
                fontWeight: 600,
                color: 'var(--blue)',
                background: 'var(--blue-chip-bg)',
                borderRadius: 99,
                padding: '3px 10px',
                marginLeft: 6,
              }}
            >
              {t.modes.createRecommended}
            </span>
          </div>
          <div className="option-card-desc">{t.modes.createDesc}</div>
        </button>
        <button
          type="button"
          className={`option-card${mode === 'nip07' ? ' selected' : ''}`}
          disabled={!hasNip07 || busy}
          onClick={() => {
            setMode('nip07')
            void run(connectNip07)
          }}
        >
          <div className="option-card-title">{t.modes.nip07Title}</div>
          <div className="option-card-desc">{hasNip07 ? t.modes.nip07DescAvailable : t.modes.nip07DescUnavailable}</div>
        </button>
        <button
          type="button"
          className={`option-card${mode === 'import' ? ' selected' : ''}`}
          onClick={() => setMode('import')}
        >
          <div className="option-card-title">{t.modes.importTitle}</div>
          <div className="option-card-desc">{t.modes.importDesc}</div>
        </button>
        <button
          type="button"
          className={`option-card${mode === 'restore' ? ' selected' : ''}`}
          onClick={() => setMode('restore')}
        >
          <div className="option-card-title">{t.modes.restoreTitle}</div>
          <div className="option-card-desc">{t.modes.restoreDesc}</div>
        </button>
      </div>

      {(mode === 'create' || mode === 'import') && (
        <form
          className="card"
          style={{ margin: 0 }}
          onSubmit={(e) => {
            e.preventDefault()
            if (passphrase !== passphraseConfirm) {
              setError(t.createImportForm.passphraseMismatch)
              return
            }
            void run(() =>
              mode === 'create'
                ? createNew(passphrase, label || t.createImportForm.defaultLabel)
                : importNsec(nsec, passphrase, label || t.createImportForm.defaultLabel),
            )
          }}
        >
          <div className="stack" style={{ gap: 11, marginBottom: 14 }}>
            {mode === 'import' && (
              <div>
                <label className="field-label" htmlFor="id-nsec">
                  {t.createImportForm.nsecLabel}
                </label>
                <input
                  id="id-nsec"
                  className="input input-block mono"
                  placeholder={t.createImportForm.nsecPlaceholder}
                  value={nsec}
                  onChange={(e) => setNsec(e.target.value)}
                />
              </div>
            )}
            <div>
              <label className="field-label" htmlFor="id-label">
                {t.createImportForm.labelLabel}{' '}
                <span style={{ fontWeight: 400 }}>{t.createImportForm.labelNote}</span>
              </label>
              <input
                id="id-label"
                className="input input-block"
                placeholder={t.createImportForm.labelPlaceholder}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="id-pass">
                {t.createImportForm.passphraseLabel}
              </label>
              <input
                id="id-pass"
                className="input input-block"
                type="password"
                placeholder={t.createImportForm.passphrasePlaceholder}
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="id-pass2">
                {t.createImportForm.repeatPassphraseLabel}
              </label>
              <input
                id="id-pass2"
                className="input input-block"
                type="password"
                value={passphraseConfirm}
                onChange={(e) => setPassphraseConfirm(e.target.value)}
              />
            </div>
          </div>
          <div className="notice-warn" style={{ borderRadius: 7, fontSize: 12, marginBottom: 16 }}>
            {t.createImportForm.noRecoveryNote}
          </div>
          <button className="btn-primary btn-big" type="submit" disabled={busy || !passphrase}>
            {busy ? t.createImportForm.working : mode === 'create' ? t.createImportForm.createIdentity : t.createImportForm.importIdentity}
          </button>
        </form>
      )}

      {mode === 'restore' && (
        <form
          className="card"
          style={{ margin: 0 }}
          onSubmit={(e) => {
            e.preventDefault()
            const file = backupFile
            if (!file) {
              setError(t.restoreForm.chooseFileFirst)
              return
            }
            void run(async () => importBackup(await file.text(), passphrase))
          }}
        >
          <div className="stack" style={{ gap: 11, marginBottom: 14 }}>
            <div>
              <label className="field-label" htmlFor="id-backup-file">
                {t.restoreForm.backupFileLabel}
              </label>
              <input
                id="id-backup-file"
                className="input input-block"
                type="file"
                accept="application/json,.json"
                onChange={(e) => setBackupFile(e.target.files?.[0])}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="id-backup-pass">
                {t.restoreForm.passphraseLabel} <span style={{ fontWeight: 400 }}>{t.restoreForm.passphraseNote}</span>
              </label>
              <input
                id="id-backup-pass"
                className="input input-block"
                type="password"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
              />
            </div>
          </div>
          <button className="btn-primary btn-big" type="submit" disabled={busy || !passphrase || !backupFile}>
            {busy ? t.restoreForm.restoring : t.restoreForm.restoreIdentity}
          </button>
        </form>
      )}

      {error && <p className="error-text" style={{ margin: '12px 0 0' }}>{error}</p>}
    </div>
  )
}
