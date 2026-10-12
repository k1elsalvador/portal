import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { nip19 } from 'nostr-tools'
import { useIdentity } from '../app/IdentityContext'
import { HighlightedNpub, IdentityAvatar } from '../components/IdentityAvatar'
import { KioskPhoto } from '../components/kit'
import { addKiosk, cacheKioskStatus, listKiosks, updateKioskRelays, type KioskRecord } from '../lib/kiosks'
import { sendCommand } from '../lib/commands'
import { publishToRelays } from '../lib/nostr'
import { buildPairingRequestEvent } from '../lib/pairing'
import { npubFromHex, type Signer } from '../lib/identity'
import { isSecureRelayUrl } from '../lib/relays'
import type { NostrStatusDto } from '../lib/protocol'
import { useT } from '../lib/i18n/LocaleContext'
import enrollDict from '../lib/i18n/dict/enroll'
import identitySetupDict from '../lib/i18n/dict/identitySetup'

function resolveKioskPubkey(raw: string | null): string | undefined {
  if (!raw) return undefined
  const trimmed = raw.trim()
  if (trimmed.startsWith('npub1')) {
    try {
      const decoded = nip19.decode(trimmed)
      return decoded.type === 'npub' ? decoded.data : undefined
    } catch {
      return undefined
    }
  }
  return /^[0-9a-f]{64}$/i.test(trimmed) ? trimmed.toLowerCase() : undefined
}

/** Phones: don't auto-raise the keyboard on load (it covers the form); desktop: do. */
function hasFinePointer(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches
}

/** Brings a field into view (clear of the sticky action bar) and focuses it. */
function revealField(el: HTMLElement | null) {
  if (!el) return
  el.scrollIntoView({ block: 'center', behavior: 'smooth' })
  el.focus({ preventScroll: true })
}

const POLL_INTERVAL_MS = 5_000
// Generous, but this is purely our own giving-up point -- the request itself may already have
// gone unnoticed if the operator closed the kiosk's Configuration screen before we even sent it.
const POLL_TIMEOUT_MS = 10 * 60 * 1000

type Phase =
  | { kind: 'checking' }
  | { kind: 'compose' }
  | { kind: 'sending' }
  | { kind: 'waiting' }
  | { kind: 'approved' }
  | { kind: 'already-enrolled' }
  | { kind: 'timed-out' }
  | { kind: 'error'; message: string }

export function EnrollPage() {
  const [params] = useSearchParams()
  const { state, unlock, startEphemeral } = useIdentity()
  const t = useT(enrollDict)
  const kioskPubkeyHex = useMemo(() => resolveKioskPubkey(params.get('npub')), [params])
  // Required, per the kiosk's own link-generation contract: without at least one relay the kiosk
  // is known to be listening on, there is no way to deliver the 3912 to it -- the kiosk's UI
  // itself refuses to generate a link when it has none, so an empty list here means a stale or
  // hand-edited link, not a normal state to silently fall back from.
  const rawLinkRelays = useMemo(
    () => params.getAll('relay').map((r) => r.trim()).filter(Boolean),
    [params],
  )
  // One plaintext or malformed relay makes the whole link untrustworthy: a hand-edited link
  // shouldn't half-work, and these relays get saved and used for later commands.
  const linkHasInsecureRelay = rawLinkRelays.some((r) => !isSecureRelayUrl(r))
  const linkRelays = useMemo(() => (linkHasInsecureRelay ? [] : rawLinkRelays), [linkHasInsecureRelay, rawLinkRelays])
  const linkIsUsable = !!kioskPubkeyHex && linkRelays.length > 0

  const myPubkeyHex = state.status === 'locked' || state.status === 'unlocked' ? state.pubkeyHex : undefined
  // The name stored with a saved local key is fixed (kiosks that trust the key cache it against
  // that name), so it is shown read-only; a fresh, imported or NIP-07 identity has none yet.
  const storedName =
    state.status === 'locked'
      ? state.label
      : state.status === 'unlocked' && state.source === 'local' && !state.unsaved
        ? state.label
        : undefined
  const nameIsFixed = !!storedName?.trim()

  const [phase, setPhase] = useState<Phase>({ kind: 'checking' })
  const [existingKiosk, setExistingKiosk] = useState<KioskRecord | null>(null)
  const [kioskLabel, setKioskLabel] = useState('')
  const [candidateLabel, setCandidateLabel] = useState('')
  const [passphrase, setPassphrase] = useState('')
  const [formError, setFormError] = useState<string | undefined>()
  const nameRef = useRef<HTMLInputElement>(null)
  const passRef = useRef<HTMLInputElement>(null)
  const [attempted, setAttempted] = useState(false)
  const kioskLabelTouched = useRef(false)
  const autoStarted = useRef(false)
  const pollHandle = useRef<ReturnType<typeof setInterval> | undefined>(undefined)

  // No key in this browser yet: make one right away (in memory only, no passphrase yet) so the
  // form can show the identity that will send the request. The passphrase comes after approval.
  useEffect(() => {
    if (!linkIsUsable || state.status !== 'none' || autoStarted.current) return
    autoStarted.current = true
    void startEphemeral()
  }, [linkIsUsable, state.status, startEphemeral])

  // Look up whether this kiosk is already known (and possibly already-trusted) before showing
  // anything else, and pre-fill a sensible kiosk label for the compose form.
  useEffect(() => {
    if (!linkIsUsable || !myPubkeyHex) return
    let cancelled = false
    void (async () => {
      const kiosks = await listKiosks()
      if (cancelled) return

      const known = kiosks.find((k) => k.pubkeyHex === kioskPubkeyHex) ?? null
      setExistingKiosk(known)
      if (!known && !kioskLabelTouched.current) {
        const taken = new Set(kiosks.map((k) => k.label))
        let n = 1
        while (taken.has(t.nextKioskLabel(n))) n += 1
        setKioskLabel(t.nextKioskLabel(n))
      }

      let next: Phase = { kind: 'compose' }
      if (known) {
        const status = known.cachedStatus as NostrStatusDto | undefined
        if (status?.admins.some((a) => a.pubkeyHex === myPubkeyHex)) next = { kind: 'already-enrolled' }
      }
      setPhase((current) => (current.kind === 'checking' || current.kind === 'compose' ? next : current))
    })()
    return () => {
      cancelled = true
    }
  }, [linkIsUsable, kioskPubkeyHex, myPubkeyHex, t])

  useEffect(
    () => () => {
      if (pollHandle.current) clearInterval(pollHandle.current)
    },
    [],
  )

  if (!kioskPubkeyHex) {
    return (
      <Shell>
        <h1 className="page-title" style={{ textAlign: 'center', marginBottom: 8 }}>
          {t.invitationTitle}
        </h1>
        <p className="error-text" style={{ textAlign: 'center' }}>
          {t.invalidLinkErrorPre}
          <code>npub</code>
          {t.invalidLinkErrorPost}
        </p>
      </Shell>
    )
  }

  if (linkRelays.length === 0) {
    return (
      <Shell>
        <h1 className="page-title" style={{ textAlign: 'center', marginBottom: 8 }}>
          {t.invitationTitle}
        </h1>
        <p className="error-text" style={{ textAlign: 'center' }}>
          {linkHasInsecureRelay ? t.insecureRelayError : t.noRelayError}
        </p>
      </Shell>
    )
  }

  if (!myPubkeyHex || phase.kind === 'checking') {
    return (
      <Shell>
        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="dot dot-gray dot-pulse" />
          <span className="muted">{t.checkingText}</span>
        </div>
      </Shell>
    )
  }

  // Captured as plain consts (rather than relying on narrowing of `kioskPubkeyHex` to persist
  // into the closures below) since they're used inside nested async functions.
  const kioskHex: string = kioskPubkeyHex
  const identityHex: string = myPubkeyHex
  const isLocked = state.status === 'locked'
  const keyIsUnsaved = state.status === 'unlocked' && !!state.unsaved
  const nameValue = nameIsFixed ? (storedName ?? '') : candidateLabel
  // The link's relays are used only to deliver the request and watch for the approval; nothing is
  // saved from the link itself. Once the kiosk approves, we keep the relays the kiosk reports.
  // Union in anything already on file for it too, in case that covers a relay the link omitted.
  const pollRelays = existingKiosk
    ? Array.from(new Set([...existingKiosk.relays, ...linkRelays]))
    : linkRelays
  const kioskLabelToSave = kioskLabel.trim() || t.defaultKioskLabel(kioskHex.slice(0, 8))
  const nameMissing = nameValue.trim() === ''
  const passphraseMissing = isLocked && passphrase === ''
  const showNameError = attempted && nameMissing
  const showPassError = attempted && passphraseMissing

  async function sendRequest() {
    // The button is always enabled: a tap with something missing points at the first missing field.
    if (nameMissing || passphraseMissing) {
      setAttempted(true)
      revealField(nameMissing ? nameRef.current : passRef.current)
      return
    }
    setFormError(undefined)
    setPhase({ kind: 'sending' })
    try {
      let signer: Signer
      if (state.status === 'unlocked') {
        signer = state.signer
      } else if (state.status === 'locked') {
        try {
          signer = await unlock(passphrase)
        } catch (err) {
          setFormError(err instanceof Error ? err.message : String(err))
          setPhase({ kind: 'compose' })
          return
        }
      } else {
        return
      }

      const event = await buildPairingRequestEvent(signer, kioskHex, nameValue.trim() || undefined)
      await publishToRelays(linkRelays, event)

      setPhase({ kind: 'waiting' })
      const startedAt = Date.now()
      pollHandle.current = setInterval(() => {
        void (async () => {
          if (Date.now() - startedAt > POLL_TIMEOUT_MS) {
            if (pollHandle.current) clearInterval(pollHandle.current)
            setPhase({ kind: 'timed-out' })
            return
          }
          const result = await sendCommand(
            'nostr.status',
            undefined,
            { signer, kioskPubkeyHex: kioskHex, relays: pollRelays },
            { timeoutMs: 4_000 },
          )
          if (result.kind === 'ok' && result.result.admins.some((a) => a.pubkeyHex === identityHex)) {
            if (pollHandle.current) clearInterval(pollHandle.current)
            // Approved: only now does the kiosk enter the list, with the relays it says it uses
            // (secure ones only). If it reports none we can use, fall back to the ones that just
            // worked. These stay on this kiosk's record; they never join any other kiosk's relays.
            const reported = result.result.relays.map((r) => r.url).filter(isSecureRelayUrl)
            const kept = reported.length > 0 ? reported : linkRelays
            if (existingKiosk) {
              await updateKioskRelays(kioskHex, Array.from(new Set([...existingKiosk.relays, ...kept])))
            } else {
              await addKiosk(kioskHex, kioskLabelToSave, kept)
            }
            await cacheKioskStatus(kioskHex, result.result)
            setPhase({ kind: 'approved' })
          }
        })()
      }, POLL_INTERVAL_MS)
    } catch (err) {
      setPhase({ kind: 'error', message: err instanceof Error ? err.message : String(err) })
    }
  }

  if (phase.kind === 'already-enrolled' || phase.kind === 'approved') {
    return (
      <Shell>
        <div className="card" style={{ textAlign: 'center', padding: '36px 28px 28px' }}>
          <div className="success-check" aria-hidden="true">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </div>
          <h1 className="success-title">{phase.kind === 'approved' ? t.approvedPill : t.alreadyEnrolledPill}</h1>
          <p className="muted" style={{ margin: '0 auto 22px', maxWidth: 380, lineHeight: 1.6 }}>
            {phase.kind === 'approved' ? t.approvedBody : t.alreadyEnrolledBody}
          </p>
          {keyIsUnsaved ? (
            <div style={{ borderTop: '1px solid var(--border-hairline)', paddingTop: 22 }}>
              <ProtectKeyForm label={nameValue.trim()} />
            </div>
          ) : (
            <Link className="btn-primary" to={`/kiosk/${kioskPubkeyHex}`} style={{ display: 'inline-block' }}>
              {t.goToKiosk}
            </Link>
          )}
        </div>
      </Shell>
    )
  }

  const isComposing = phase.kind === 'compose' || phase.kind === 'sending'

  return (
    <Shell>
      <h1 className="page-title" style={{ textAlign: 'center', marginBottom: 8 }}>
        {t.invitationTitle}
      </h1>
      <p className="muted" style={{ margin: '0 0 24px', lineHeight: 1.6, textAlign: 'center' }}>
        {isLocked ? t.formIntroLocked : t.formIntro}
      </p>

      {isComposing ? (
        <>
          <div className="card">
            <div className="stack" style={{ gap: 18 }}>
              <div className="frow">
                <KioskPhoto size={44} className="frow-lead" style={{ borderRadius: '50%', padding: 4 }} />
                <div>
                  <label className="field-label" htmlFor="enroll-kiosk-label">
                    {t.kioskLabelFieldLabel}
                    {!existingKiosk && <span style={{ fontWeight: 400 }}>{t.kioskLabelFieldNote}</span>}
                  </label>
                  <input
                    id="enroll-kiosk-label"
                    className="input input-block"
                    placeholder={t.kioskLabelPlaceholder}
                    value={existingKiosk ? existingKiosk.label : kioskLabel}
                    readOnly={!!existingKiosk}
                    onChange={(e) => {
                      kioskLabelTouched.current = true
                      setKioskLabel(e.target.value)
                    }}
                  />
                </div>
              </div>

              <div className="frow">
                <span />
                <div>
                  <label className="field-label" htmlFor="enroll-candidate-label">
                    {t.yourNameFieldLabel}
                    {!nameIsFixed && <span style={{ fontWeight: 400 }}>{t.yourNameFieldNote}</span>}
                  </label>
                  <input
                    id="enroll-candidate-label"
                    ref={nameRef}
                    className={`input input-block scroll-clear${showNameError ? ' invalid' : ''}`}
                    placeholder={t.yourNamePlaceholder}
                    value={nameValue}
                    readOnly={nameIsFixed}
                    // The name is the one thing a first-time visitor has to fill in.
                    autoFocus={!nameIsFixed && hasFinePointer()}
                    enterKeyHint="go"
                    aria-invalid={showNameError}
                    aria-describedby={showNameError ? 'enroll-name-error' : undefined}
                    onChange={(e) => setCandidateLabel(e.target.value)}
                  />
                  {showNameError && (
                    <p id="enroll-name-error" className="field-error" role="alert">
                      {t.nameRequired}
                    </p>
                  )}
                </div>
              </div>

              <div className="frow">
                <IdentityAvatar pubkeyHex={identityHex} size={44} className="frow-lead" />
                <div>
                  <div className="field-label">{t.yourIdentityLabel}</div>
                  <div className="id-field">
                    <HighlightedNpub pubkeyHex={identityHex} />
                    {isLocked ? (
                      <span className="id-field-tag id-field-tag-muted">{t.lockedTag}</span>
                    ) : keyIsUnsaved ? (
                      <span className="id-field-tag">{t.newKeyTag}</span>
                    ) : null}
                  </div>
                  {isLocked && (
                    <>
                      <label className="field-label" htmlFor="enroll-passphrase" style={{ marginTop: 12 }}>
                        {t.passphraseToUnlock}
                      </label>
                      <PasswordField
                        id="enroll-passphrase"
                        ref={passRef}
                        className={`input input-block scroll-clear${showPassError ? ' invalid' : ''}`}
                        autoComplete="current-password"
                        enterKeyHint="go"
                        aria-invalid={showPassError}
                        aria-describedby={showPassError ? 'enroll-pass-error' : undefined}
                        placeholder={t.passphraseToUnlockPlaceholder}
                        value={passphrase}
                        onChange={(e) => setPassphrase(e.target.value)}
                      />
                      {showPassError && (
                        <p id="enroll-pass-error" className="field-error" role="alert">
                          {t.passphraseRequired}
                        </p>
                      )}
                    </>
                  )}
                  {keyIsUnsaved && <p className="faint field-hint">{t.newKeyHint}</p>}
                </div>
              </div>

              <details className="adv">
                <summary>
                  {t.advanced} <span className="adv-caret">▾</span>
                </summary>
                <div className="adv-body">
                  <div className="adv-section">
                    <div className="adv-section-title">{t.advKioskTitle}</div>
                    <div className="adv-label">{t.advKioskNpub}</div>
                    <div className="mono-box">{npubFromHex(kioskHex)}</div>
                    <div className="adv-label" style={{ marginTop: 12 }}>{t.listeningOn}</div>
                    <div className="stack" style={{ gap: 6 }}>
                      {linkRelays.map((relay) => (
                        <div key={relay} className="mono-box">
                          {relay}
                        </div>
                      ))}
                    </div>
                  </div>
                  {(keyIsUnsaved || (state.status === 'unlocked' && state.source === 'nip07')) && (
                    <div className="adv-section">
                      <div className="adv-section-title">{t.advIdentityTitle}</div>
                      <IdentityOptions />
                    </div>
                  )}
                </div>
              </details>
            </div>
          </div>

          <div className="notice-warn" style={{ marginBottom: 16 }}>
            <strong>{t.timingMattersStrong}</strong> {t.timingMattersBody}
          </div>
          {formError && <p className="error-text" style={{ margin: '0 0 12px' }}>{formError}</p>}
          <p className="faint" style={{ margin: '0 0 12px', textAlign: 'center', lineHeight: 1.55, fontSize: 11.5 }}>
            {t.sharesKeyNote}
          </p>
          <div className="action-bar">
            <button
              type="button"
              className="btn-primary btn-big"
              disabled={phase.kind === 'sending'}
              onClick={() => void sendRequest()}
            >
              {phase.kind === 'sending' ? t.sending : t.sendAdminRequest}
            </button>
          </div>
        </>
      ) : (
        <div className="card">
          <div className="row" style={{ gap: 14 }}>
            <KioskPhoto size={44} style={{ borderRadius: '50%', padding: 4 }} />
            <div style={{ fontSize: 14, fontWeight: 700, minWidth: 0 }}>
              {existingKiosk ? existingKiosk.label : kioskLabel}
            </div>
          </div>
          <div
            className="row"
            style={{ gap: 14, marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border-hairline)' }}
          >
            <IdentityAvatar pubkeyHex={identityHex} size={44} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 700 }}>{nameValue}</div>
              <div style={{ fontSize: 11.5, marginTop: 2 }}>
                <HighlightedNpub pubkeyHex={identityHex} />
              </div>
            </div>
          </div>
        </div>
      )}

      {phase.kind === 'waiting' && (
        <div className="card" style={{ textAlign: 'center', padding: 22 }}>
          <div
            className="row"
            style={{ display: 'inline-flex', gap: 9, fontSize: 13.5, fontWeight: 700, color: 'var(--navy)' }}
          >
            <span className="dot dot-gold dot-pulse" style={{ width: 9, height: 9 }} />
            {t.waitingTitle}
          </div>
          <p className="muted" style={{ margin: '12px auto 0', lineHeight: 1.6, maxWidth: 420, fontSize: 12.5 }}>
            {t.waitingBody}
          </p>
          {keyIsUnsaved && (
            <p className="notice-warn" style={{ margin: '14px auto 0', maxWidth: 420, textAlign: 'left' }}>
              {t.waitingUnsavedKeyNote}
            </p>
          )}
          <button
            type="button"
            className="btn"
            style={{ marginTop: 16 }}
            onClick={() => {
              if (pollHandle.current) clearInterval(pollHandle.current)
              setPhase({ kind: 'compose' })
            }}
          >
            {t.sendAgain}
          </button>
        </div>
      )}

      {phase.kind === 'timed-out' && (
        <div className="card">
          <p className="muted" style={{ margin: '0 0 12px', lineHeight: 1.6 }}>
            {t.timedOutBody(Math.round(POLL_TIMEOUT_MS / 60_000))}
          </p>
          <button type="button" className="btn" onClick={() => setPhase({ kind: 'compose' })}>
            {t.tryAgain}
          </button>
        </div>
      )}

      {phase.kind === 'error' && (
        <div className="card">
          <p className="error-text" style={{ margin: '0 0 12px' }}>{phase.message}</p>
          <button type="button" className="btn" onClick={() => setPhase({ kind: 'compose' })}>
            {t.back}
          </button>
        </div>
      )}
    </Shell>
  )
}

/** The identity choices under Advanced: import an nsec, use a NIP-07 extension, or restore a backup. */
function IdentityOptions() {
  const { hasNip07, startEphemeral, importBackup, connectNip07 } = useIdentity()
  const t = useT(enrollDict)
  const [open, setOpen] = useState<'import' | 'restore' | null>(null)
  const [nsec, setNsec] = useState('')
  const [backupFile, setBackupFile] = useState<File | undefined>()
  const [backupPassphrase, setBackupPassphrase] = useState('')
  const [error, setError] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)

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

  return (
    <div className="stack" style={{ gap: 8 }}>
      <button
        type="button"
        className={`option-card${open === 'import' ? ' selected' : ''}`}
        aria-expanded={open === 'import'}
        onClick={() => setOpen(open === 'import' ? null : 'import')}
      >
        <div className="option-card-title">{t.importKeyTitle}</div>
        <div className="option-card-desc">{t.importKeyDesc}</div>
      </button>
      {open === 'import' && (
        <form
          className="adv-panel"
          onSubmit={(e) => {
            e.preventDefault()
            void run(() => startEphemeral(nsec.trim()))
          }}
        >
          <label className="field-label" htmlFor="enroll-nsec">
            {t.importKeyLabel}
          </label>
          <input
            id="enroll-nsec"
            className="input input-block mono"
            placeholder={t.importKeyPlaceholder}
            autoComplete="off"
            value={nsec}
            onChange={(e) => setNsec(e.target.value)}
          />
          <p className="faint field-hint">{t.importKeyNote}</p>
          <button type="submit" className="btn-primary" disabled={busy || !nsec.trim()} style={{ marginTop: 10 }}>
            {t.useThisKey}
          </button>
        </form>
      )}

      <button
        type="button"
        className="option-card"
        disabled={!hasNip07 || busy}
        onClick={() => void run(connectNip07)}
      >
        <div className="option-card-title">{t.extensionTitle}</div>
        <div className="option-card-desc">{hasNip07 ? t.extensionDescAvailable : t.extensionDescUnavailable}</div>
      </button>

      <button
        type="button"
        className={`option-card${open === 'restore' ? ' selected' : ''}`}
        aria-expanded={open === 'restore'}
        onClick={() => setOpen(open === 'restore' ? null : 'restore')}
      >
        <div className="option-card-title">{t.restoreTitle}</div>
        <div className="option-card-desc">{t.restoreDesc}</div>
      </button>
      {open === 'restore' && (
        <form
          className="adv-panel"
          onSubmit={(e) => {
            e.preventDefault()
            const file = backupFile
            if (!file) {
              setError(t.restoreChooseFile)
              return
            }
            void run(async () => importBackup(await file.text(), backupPassphrase))
          }}
        >
          <label className="field-label" htmlFor="enroll-backup-file">
            {t.restoreFileLabel}
          </label>
          <input
            id="enroll-backup-file"
            className="input input-block"
            type="file"
            accept="application/json,.json"
            onChange={(e) => setBackupFile(e.target.files?.[0])}
          />
          <label className="field-label" htmlFor="enroll-backup-pass" style={{ marginTop: 10 }}>
            {t.restorePassphraseLabel}
          </label>
          <PasswordField
            id="enroll-backup-pass"
            className="input input-block"
            value={backupPassphrase}
            onChange={(e) => setBackupPassphrase(e.target.value)}
          />
          <button
            type="submit"
            className="btn-primary"
            disabled={busy || !backupFile || !backupPassphrase}
            style={{ marginTop: 10 }}
          >
            {t.restoreAction}
          </button>
        </form>
      )}
      {error && <p className="error-text" style={{ margin: 0 }}>{error}</p>}
    </div>
  )
}

/** A password input with a Show/Hide text toggle (clearer than an icon, and fixes mistyping on phones). */
function PasswordField(props: Omit<React.ComponentProps<'input'>, 'type'>) {
  const t = useT(enrollDict)
  const [shown, setShown] = useState(false)
  const { className, ...rest } = props
  return (
    <div className="pw-wrap">
      <input {...rest} className={`${className ?? ''} pw-input`} type={shown ? 'text' : 'password'} />
      <button
        type="button"
        className="pw-toggle"
        aria-pressed={shown}
        // Keep focus (and the phone keyboard) in the field when toggling.
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setShown((v) => !v)}
      >
        {shown ? t.hidePassphrase : t.showPassphrase}
      </button>
    </div>
  )
}

/** Shown once the kiosk approves a key that has only lived in memory so far. */
function ProtectKeyForm({ label }: { label: string }) {
  const { protectEphemeral } = useIdentity()
  const t = useT(enrollDict)
  const tId = useT(identitySetupDict)
  const [passphrase, setPassphrase] = useState('')
  const [passphraseConfirm, setPassphraseConfirm] = useState('')
  const [error, setError] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)
  const [attempted, setAttempted] = useState(false)
  const passRef = useRef<HTMLInputElement>(null)
  const repeatRef = useRef<HTMLInputElement>(null)
  const passMissing = attempted && passphrase === ''
  const repeatMismatch = attempted && passphrase !== '' && passphrase !== passphraseConfirm

  return (
    <form
      style={{ textAlign: 'left', maxWidth: 380, margin: '0 auto' }}
      onSubmit={(e) => {
        e.preventDefault()
        // Always tappable: point at the first field that needs attention instead of staying disabled.
        if (passphrase === '' || passphrase !== passphraseConfirm) {
          setAttempted(true)
          revealField(passphrase === '' ? passRef.current : repeatRef.current)
          return
        }
        setError(undefined)
        setBusy(true)
        protectEphemeral(passphrase, label || tId.createImportForm.defaultLabel)
          .catch((err) => setError(err instanceof Error ? err.message : String(err)))
          .finally(() => setBusy(false))
      }}
    >
      <h2 style={{ margin: '0 0 4px', fontSize: 15 }}>{t.protectTitle}</h2>
      <p className="muted" style={{ margin: '0 0 14px', fontSize: 12.5, lineHeight: 1.6 }}>{t.protectBody}</p>
      <div className="stack" style={{ gap: 11, marginBottom: 14 }}>
        <div>
          <label className="field-label" htmlFor="protect-pass">
            {tId.createImportForm.passphraseLabel}
          </label>
          <PasswordField
            id="protect-pass"
            ref={passRef}
            className={`input input-block scroll-clear${passMissing ? ' invalid' : ''}`}
            autoFocus={hasFinePointer()}
            autoComplete="new-password"
            enterKeyHint="next"
            aria-invalid={passMissing}
            aria-describedby={passMissing ? 'protect-pass-error' : undefined}
            placeholder={tId.createImportForm.passphrasePlaceholder}
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
          />
          {passMissing && (
            <p id="protect-pass-error" className="field-error" role="alert">
              {t.protectPassphraseRequired}
            </p>
          )}
        </div>
        <div>
          <label className="field-label" htmlFor="protect-pass2">
            {tId.createImportForm.repeatPassphraseLabel}
          </label>
          <PasswordField
            id="protect-pass2"
            ref={repeatRef}
            className={`input input-block scroll-clear${repeatMismatch ? ' invalid' : ''}`}
            autoComplete="new-password"
            enterKeyHint="go"
            aria-invalid={repeatMismatch}
            aria-describedby={repeatMismatch ? 'protect-pass2-error' : undefined}
            value={passphraseConfirm}
            onChange={(e) => setPassphraseConfirm(e.target.value)}
          />
          {repeatMismatch && (
            <p id="protect-pass2-error" className="field-error" role="alert">
              {tId.createImportForm.passphraseMismatch}
            </p>
          )}
        </div>
      </div>
      <div className="notice-warn" style={{ borderRadius: 7, fontSize: 12, marginBottom: 16 }}>
        {tId.createImportForm.noRecoveryNote}
      </div>
      {error && <p className="error-text" style={{ margin: '0 0 12px' }}>{error}</p>}
      <div className="action-bar action-bar-card">
        <button className="btn-primary btn-big" type="submit" disabled={busy}>
          {busy ? tId.createImportForm.working : t.protectAction}
        </button>
      </div>
    </form>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="page-narrow">
      <div className="page-narrow-inner">{children}</div>
    </main>
  )
}
