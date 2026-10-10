import { useCallback, useEffect, useMemo, useState } from 'react'
import { useIdentity } from '../app/IdentityContext'
import { Pill } from '../components/kit'
import { listKiosks, type KioskRecord } from '../lib/kiosks'
import { DEFAULT_RELAY_URL, filterEnabledRelays, listKnownRelays, setRelayEnabled, type RelayRecord } from '../lib/relays'
import { getRelayConnectionStatus, testRelayConnection } from '../lib/nostr'
import { useT } from '../lib/i18n/LocaleContext'
import relaysDict from '../lib/i18n/dict/relays'
import commonDict from '../lib/i18n/dict/common'

/**
 * A portal-wide on/off switch for each relay any kiosk lists. Switching one off stops the portal
 * from using it for every kiosk that lists it; it never makes a kiosk use a relay it does not list
 * (see `filterEnabledRelays`, used wherever a command is sent).
 */
export function RelaysPage() {
  const { state } = useIdentity()
  const t = useT(relaysDict)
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
        <div className="card">
          <RelaysPanel />
        </div>
      </div>
    </main>
  )
}

function RelaysPanel() {
  const [kiosks, setKiosks] = useState<KioskRecord[]>()
  const [relays, setRelays] = useState<RelayRecord[]>()
  const [liveStatus, setLiveStatus] = useState<Record<string, boolean | 'unknown'>>({})
  const [togglingUrl, setTogglingUrl] = useState<string>()
  const t = useT(relaysDict)
  const tc = useT(commonDict)

  const reload = useCallback(async () => {
    const [k, r] = await Promise.all([listKiosks(), listKnownRelays()])
    setKiosks(k)
    setRelays(r)
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  const relayUrls = useMemo(() => (relays ?? []).map((r) => r.url), [relays])

  useEffect(() => {
    if (relayUrls.length === 0) {
      setLiveStatus({})
      return
    }
    let cancelled = false
    // listConnectionStatus() only reflects relays the pool has already tried to reach -- dial
    // each known relay once (even a disabled one, so the status is informative if you're deciding
    // whether to re-enable it) so it doesn't just show "unknown" forever, then poll the cheap
    // snapshot while this page stays open.
    void Promise.all(relayUrls.map((url) => testRelayConnection(url))).then(() => {
      if (!cancelled) setLiveStatus(getRelayConnectionStatus(relayUrls))
    })
    const interval = setInterval(() => {
      if (!cancelled) setLiveStatus(getRelayConnectionStatus(relayUrls))
    }, 3000)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [relayUrls])

  async function toggle(url: string, enabled: boolean) {
    setTogglingUrl(url)
    try {
      await setRelayEnabled(url, enabled)
      setRelays(await listKnownRelays())
    } finally {
      setTogglingUrl(undefined)
    }
  }

  return (
    <div>
      {(kiosks === undefined || relays === undefined) && <p className="muted" style={{ margin: 0 }}>{tc.loading}</p>}
      {kiosks !== undefined && relays !== undefined && (
        <>
          <div className="stack" style={{ gap: 8, marginBottom: 16 }}>
            {relays.map((relay) => {
              const usedBy = kiosks.filter((k) => k.relays.includes(relay.url))
              // Kiosks for which this is the *only* relay recorded against them that's still
              // enabled -- turning this one off leaves nothing on file to reach them by (the
              // portal will still try every other enabled relay, but has no specific reason to
              // expect any of them to work for this kiosk).
              const wouldStrand = relay.enabled
                ? usedBy.filter((k) => {
                    const enabled = filterEnabledRelays(k.relays, relays)
                    return enabled.length === 1 && enabled[0] === relay.url
                  })
                : []
              const connected = liveStatus[relay.url]
              return (
                <div key={relay.url} className={`relay-row${relay.enabled ? '' : ' disabled'}`} style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                  <div className="row" style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span className={`dot dot-lg ${connected === true ? 'dot-green' : connected === false ? 'dot-idle' : 'dot-gray'}`} />
                    <span className="mono" style={{ wordBreak: 'break-all' }}>{relay.url}</span>
                    {relay.url === DEFAULT_RELAY_URL && (
                      <span className="faint" style={{ fontSize: 11 }}>{t.defaultBadge}</span>
                    )}
                    <span className="faint" style={{ fontSize: 11 }}>
                      {connected === true ? t.statusConnected : connected === false ? t.statusUnreachable : t.statusChecking}
                    </span>
                    <span style={{ flex: 1 }} />
                    <span className="faint" style={{ fontSize: 11 }} title={usedBy.map((k) => k.label).join(', ') || undefined}>
                      {t.kiosksOnRecord(usedBy.length)}
                    </span>
                    <Pill tone={relay.enabled ? 'ok' : 'neutral'}>{relay.enabled ? t.inUse : t.off}</Pill>
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: '5px 12px', fontSize: 11.5 }}
                      disabled={togglingUrl === relay.url}
                      onClick={() => void toggle(relay.url, !relay.enabled)}
                    >
                      {relay.enabled ? t.turnOff : t.turnOn}
                    </button>
                  </div>
                  {wouldStrand.length > 0 && (
                    <p className="error-text" style={{ margin: '8px 0 0', fontSize: 11.5 }}>
                      {t.wouldStrand(wouldStrand.map((k) => k.label).join(', '), wouldStrand.length > 1)}
                    </p>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

