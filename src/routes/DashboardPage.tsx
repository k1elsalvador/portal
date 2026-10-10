import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useIdentity } from '../app/IdentityContext'
import { cacheKioskStatus, listKiosks, type KioskRecord } from '../lib/kiosks'
import { filterEnabledRelays, listKnownRelays } from '../lib/relays'
import { sendCommand } from '../lib/commands'
import { npubFromHex } from '../lib/identity'
import { METHOD_NAMES, type NostrStatusDto } from '../lib/protocol'
import { KioskPhoto, Pill } from '../components/kit'
import { shortNpub } from '../lib/format'
import { useT } from '../lib/i18n/LocaleContext'
import dashboardDict from '../lib/i18n/dict/dashboard'

/**
 * Per-kiosk live check state. "No response" is deliberately ambiguous wording-wise:
 * offline / Nostr disabled / wrong relay / untrusted are indistinguishable by protocol
 * design, and the copy must never assert one specific cause.
 */
type CheckState =
  | { kind: 'checking' }
  | { kind: 'ok'; status: NostrStatusDto }
  | { kind: 'no-response' }
  | { kind: 'error'; message: string }

export function DashboardPage() {
  const { state } = useIdentity()
  const [kiosks, setKiosks] = useState<KioskRecord[]>()
  const [checks, setChecks] = useState<Record<string, CheckState>>({})
  const t = useT(dashboardDict)

  const signer = state.status === 'unlocked' ? state.signer : undefined

  const checkKiosk = useCallback(
    async (kiosk: KioskRecord) => {
      if (!signer) return
      setChecks((prev) => ({ ...prev, [kiosk.pubkeyHex]: { kind: 'checking' } }))
      // Fetched fresh on every call, not from component state -- this used to read a `knownRelays`
      // state variable seeded by its own mount-time effect, defaulting to `[]` until that resolved.
      // Since listKnownRelays() does strictly more IndexedDB work than the listKiosks() call below
      // (it also self-heals from the kiosks table), it reliably lost the race: this ran once with
      // an empty relay list -- guaranteed to time out at 15s -- and then again correctly a moment
      // later once the state caught up. Both writes landed in the same `checks` slot with no
      // ordering guard, so the stale empty-relay timeout would arrive *after* the real, successful
      // result and silently clobber it back to "no response" a few seconds after a kiosk had
      // already shown as responding. Fetching fresh here removes the race entirely.
      const knownRelays = await listKnownRelays()
      // Per-kiosk: only this kiosk's own relays (minus any switched off), never a shared pool.
      const result = await sendCommand(
        'nostr.status',
        undefined,
        { signer, kioskPubkeyHex: kiosk.pubkeyHex, relays: filterEnabledRelays(kiosk.relays, knownRelays) },
        { timeoutMs: 15_000 },
      )
      if (result.kind === 'ok') {
        await cacheKioskStatus(kiosk.pubkeyHex, result.result)
        setChecks((prev) => ({ ...prev, [kiosk.pubkeyHex]: { kind: 'ok', status: result.result } }))
      } else if (result.kind === 'timeout') {
        setChecks((prev) => ({ ...prev, [kiosk.pubkeyHex]: { kind: 'no-response' } }))
      } else {
        setChecks((prev) => ({ ...prev, [kiosk.pubkeyHex]: { kind: 'error', message: result.error } }))
      }
    },
    [signer],
  )

  // Every kiosk is checked automatically, in parallel, the moment the page opens -- each
  // card resolves independently as its own answer arrives (or doesn't).
  useEffect(() => {
    if (!signer) return
    let cancelled = false
    void listKiosks().then((all) => {
      if (cancelled) return
      setKiosks(all)
      for (const kiosk of all) void checkKiosk(kiosk)
    })
    return () => {
      cancelled = true
    }
  }, [signer, checkKiosk])

  const [privacyBefore, privacyAfterInvite] = t.privacyNoteTemplate.split('{{inviteLink}}')
  const [privacyBetween, privacyAfter] = privacyAfterInvite.split('{{addManually}}')

  return (
    <main className="page">
      <div style={{ marginBottom: 6 }}>
        <h1 className="page-title">{t.pageTitle}</h1>
        <p className="muted" style={{ margin: '6px 0 0' }}>
          {t.autoCheckNote}
        </p>
      </div>
      <p className="faint" style={{ margin: '0 0 22px' }}>
        {privacyBefore}
        <strong style={{ color: 'var(--muted)' }}>{t.inviteLinkText}</strong>
        {privacyBetween}
        <Link to="/add-kiosk">{t.addManuallyText}</Link>
        {privacyAfter}
      </p>

      {kiosks?.length === 0 && (
        <div className="card" style={{ textAlign: 'center', padding: '40px 22px' }}>
          <KioskPhoto size={72} style={{ marginBottom: 14 }} />
          <p style={{ margin: 0, fontWeight: 700, fontSize: 14.5 }}>{t.noKiosksYet}</p>
          <p className="muted" style={{ margin: '8px auto 16px', maxWidth: 420 }}>
            {t.noKiosksDesc}
          </p>
          <Link className="btn btn-primary" to="/add-kiosk">
            {t.addAKiosk}
          </Link>
        </div>
      )}

      <div className="fleet-grid">
        {kiosks?.map((kiosk) => (
          <FleetCard
            key={kiosk.pubkeyHex}
            kiosk={kiosk}
            check={checks[kiosk.pubkeyHex] ?? { kind: 'checking' }}
            onRetry={() => void checkKiosk(kiosk)}
          />
        ))}
      </div>
    </main>
  )
}

function FleetCard({
  kiosk,
  check,
  onRetry,
}: {
  kiosk: KioskRecord
  check: CheckState
  onRetry: () => void
}) {
  const t = useT(dashboardDict)
  const npub = npubFromHex(kiosk.pubkeyHex)
  const head = (dimmed: boolean) => (
    <div className="fleet-card-head">
      <div className="row" style={{ gap: 12 }}>
        <KioskPhoto size={48} style={dimmed ? { opacity: 0.55 } : undefined} />
        <div>
          <div style={{ fontSize: 14.5, fontWeight: 700, color: dimmed ? 'var(--text-soft)' : undefined }}>
            {kiosk.label}
          </div>
          <div className="mono" style={{ fontSize: 11, color: 'var(--faint)', marginTop: 3 }}>
            {shortNpub(npub)}
          </div>
        </div>
      </div>
      {check.kind === 'ok' && (
        <Pill tone="ok" dot>
          {t.statusResponding}
        </Pill>
      )}
      {check.kind === 'checking' && (
        <Pill tone="neutral" dot pulse>
          {t.statusChecking}
        </Pill>
      )}
      {check.kind === 'no-response' && (
        <Pill tone="neutral" dot>
          {t.statusNoResponse}
        </Pill>
      )}
      {check.kind === 'error' && (
        <Pill tone="danger" dot>
          {t.statusError}
        </Pill>
      )}
    </div>
  )

  if (check.kind === 'ok') {
    const s = check.status
    return (
      <Link to={`/kiosk/${kiosk.pubkeyHex}`} className="fleet-card">
        {head(false)}
        <div className="fleet-card-stats">
          <div>
            <span className="faint">{t.statSoftware}</span>
            <br />
            <strong>{s.appVersionName}</strong>
          </div>
          <div>
            <span className="faint">{t.statRemoteMgmt}</span>
            <br />
            <strong>
              {s.enabled ? (s.connected ? t.remoteMgmtOnConnected : t.remoteMgmtOnDisconnected) : t.remoteMgmtOff}
            </strong>
          </div>
          <div>
            <span className="faint">{t.statTrustedAdmins}</span>
            <br />
            <strong>{(s.admins ?? []).length}</strong>
          </div>
          <div>
            <span className="faint">{t.statFeatures}</span>
            <br />
            <strong>
              {t.featuresCount(
                (s.supportedMethods ?? []).filter((m) => (METHOD_NAMES as readonly string[]).includes(m)).length,
                METHOD_NAMES.length,
              )}
            </strong>
          </div>
        </div>
      </Link>
    )
  }

  if (check.kind === 'checking') {
    return (
      <div className="fleet-card fleet-card-checking">
        {head(true)}
        <p className="muted" style={{ margin: '15px 0 0', fontSize: 12.5, lineHeight: 1.55 }}>
          {t.waitingForAnswer}
        </p>
      </div>
    )
  }

  return (
    <div className="fleet-card">
      {head(true)}
      {check.kind === 'no-response' ? (
        <p className="muted" style={{ margin: '15px 0 8px', fontSize: 12.5, lineHeight: 1.55 }}>
          {t.noResponseDesc}
        </p>
      ) : (
        <p className="error-text" style={{ margin: '15px 0 8px', fontSize: 12.5, lineHeight: 1.55 }}>
          {t.answeredWithError(check.kind === 'error' ? check.message : '')}
        </p>
      )}
      <div className="row" style={{ gap: 10 }}>
        <button type="button" className="btn" onClick={onRetry}>
          {t.askAgain}
        </button>
        <Link to={`/kiosk/${kiosk.pubkeyHex}`} className="btn">
          {t.openAnyway}
        </Link>
      </div>
    </div>
  )
}
