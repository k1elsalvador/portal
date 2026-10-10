import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { nip19 } from 'nostr-tools'
import { useIdentity } from '../app/IdentityContext'
import { addKiosk, cacheKioskStatus } from '../lib/kiosks'
import { isSecureRelayUrl } from '../lib/relays'
import { sendCommand } from '../lib/commands'
import type { NostrStatusDto } from '../lib/protocol'
import { Pill } from '../components/kit'
import { useT } from '../lib/i18n/LocaleContext'
import addKioskDict from '../lib/i18n/dict/addKiosk'

type CheckResult = { kind: 'status'; status: NostrStatusDto } | { kind: 'timeout' } | { kind: 'error'; error: string }

export function AddKioskPage() {
  const { state } = useIdentity()
  const navigate = useNavigate()
  const [pubkeyInput, setPubkeyInput] = useState('')
  const [label, setLabel] = useState('')
  const [relaysInput, setRelaysInput] = useState('')
  const [checking, setChecking] = useState(false)
  const [checkResult, setCheckResult] = useState<CheckResult>()
  const [error, setError] = useState<string>()
  const t = useT(addKioskDict)

  if (state.status !== 'unlocked') return null
  const { signer } = state

  const relays = relaysInput
    .split(/[\n,]/)
    .map((r) => r.trim())
    .filter(Boolean)

  function resolvePubkey(input: string): string {
    const trimmed = input.trim()
    if (trimmed.startsWith('npub1')) {
      const decoded = nip19.decode(trimmed)
      if (decoded.type !== 'npub') throw new Error(t.invalidNpub)
      return decoded.data
    }
    if (!/^[0-9a-f]{64}$/i.test(trimmed)) {
      throw new Error(t.invalidPubkey)
    }
    return trimmed.toLowerCase()
  }

  async function checkStatus() {
    setError(undefined)
    setCheckResult(undefined)
    try {
      const kioskPubkeyHex = resolvePubkey(pubkeyInput)
      if (relays.length === 0) throw new Error(t.enterRelayToCheck)
      if (!relays.every(isSecureRelayUrl)) throw new Error(t.relayMustBeWss)
      setChecking(true)
      const result = await sendCommand(
        'nostr.status',
        undefined,
        { signer, kioskPubkeyHex, relays },
        { timeoutMs: 15_000 },
      )
      if (result.kind === 'ok') setCheckResult({ kind: 'status', status: result.result })
      else if (result.kind === 'timeout') setCheckResult({ kind: 'timeout' })
      else setCheckResult({ kind: 'error', error: result.error })
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setChecking(false)
    }
  }

  async function save() {
    setError(undefined)
    try {
      const kioskPubkeyHex = resolvePubkey(pubkeyInput)
      if (relays.length === 0) throw new Error(t.enterRelay)
      if (!relays.every(isSecureRelayUrl)) throw new Error(t.relayMustBeWss)
      await addKiosk(kioskPubkeyHex, label || kioskPubkeyHex.slice(0, 8), relays)
      if (checkResult?.kind === 'status') {
        await cacheKioskStatus(kioskPubkeyHex, checkResult.status)
      }
      navigate(`/kiosk/${kioskPubkeyHex}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <main className="page-narrow">
      <div className="page-narrow-inner" style={{ maxWidth: 520 }}>
        <h1 className="page-title" style={{ textAlign: 'center', marginBottom: 8 }}>
          {t.pageTitle}
        </h1>
        <p className="muted" style={{ margin: '0 0 24px', lineHeight: 1.6, textAlign: 'center' }}>
          {t.pageDesc}
        </p>

        <div className="card">
          <div className="stack" style={{ gap: 11 }}>
            <div>
              <label className="field-label" htmlFor="add-pubkey">
                {t.pubkeyLabel}
              </label>
              <input
                id="add-pubkey"
                className="input input-block mono"
                placeholder={t.pubkeyPlaceholder}
                value={pubkeyInput}
                onChange={(e) => setPubkeyInput(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="add-label">
                {t.labelLabel} <span style={{ fontWeight: 400 }}>{t.labelNote}</span>
              </label>
              <input
                id="add-label"
                className="input input-block"
                placeholder={t.labelPlaceholder}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="add-relays">
                {t.relaysLabel} <span style={{ fontWeight: 400 }}>{t.relaysNote}</span>
              </label>
              <textarea
                id="add-relays"
                className="input input-block mono"
                placeholder={'wss://…'}
                rows={3}
                value={relaysInput}
                onChange={(e) => setRelaysInput(e.target.value)}
              />
            </div>
          </div>
          <div className="row" style={{ gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
            <button type="button" className="btn" disabled={checking || !pubkeyInput} onClick={() => void checkStatus()}>
              {checking ? t.checking : t.checkStatus}
            </button>
            <button type="button" className="btn-primary" disabled={!pubkeyInput} onClick={() => void save()}>
              {t.saveKiosk}
            </button>
          </div>
        </div>

        {error && <p className="error-text">{error}</p>}

        {checking && (
          <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="dot dot-gray dot-pulse" />
            <span className="muted">{t.waitingForAnswer}</span>
          </div>
        )}

        {checkResult?.kind === 'timeout' && (
          <div className="card">
            <p className="muted" style={{ margin: 0, lineHeight: 1.6 }}>
              {t.timeoutDesc}
            </p>
          </div>
        )}
        {checkResult?.kind === 'error' && <p className="error-text">{t.respondedWithError(checkResult.error)}</p>}
        {checkResult?.kind === 'status' && (
          <div className="card">
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
              <h3 className="card-heading" style={{ margin: 0 }}>{t.kioskResponded}</h3>
              <Pill tone="ok" dot>
                {t.responding}
              </Pill>
            </div>
            <div className="fact-row">
              <div className="fact-label" style={{ width: 150 }}>{t.software}</div>
              <div>
                {checkResult.status.appVersionName} {t.buildLabel(checkResult.status.appVersionCode)}
              </div>
            </div>
            <div className="fact-row">
              <div className="fact-label" style={{ width: 150 }}>{t.remoteManagement}</div>
              <div>{checkResult.status.enabled ? t.enabled : t.disabled}</div>
            </div>
            <div className="fact-row">
              <div className="fact-label" style={{ width: 150 }}>{t.supportedMethods}</div>
              <div>{checkResult.status.supportedMethods.length}</div>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
