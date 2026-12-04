import { useState } from 'react'
import { Link } from 'react-router-dom'
import { KioskPhoto } from '../../components/kit'
import { formatAgo, shortNpub } from '../../lib/format'
import { npubFromHex } from '../../lib/identity'
import type { NostrAdminDto, RelayStatusDto } from '../../lib/protocol'
import { LoadingNotice, NoResponseNotice, type KioskCtx } from './shared'
import { useT } from '../../lib/i18n/LocaleContext'
import kioskOverviewDict from '../../lib/i18n/dict/kioskOverview'

function formatAdded(epochMs: number | null | undefined): string {
  if (epochMs == null) return '—'
  return new Date(epochMs).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })
}

export function OverviewTab({ ctx, checking }: { ctx: KioskCtx; checking: boolean }) {
  const t = useT(kioskOverviewDict)
  const status = ctx.status
  const myPubkey = ctx.record.pubkeyHex // kiosk's own key; operator key comes from status matching below

  /** Operator-facing feature list, each gated on the method it can't work without. */
  const FEATURES: { label: string; method: string }[] = [
    { label: t.features.labels.configuration, method: 'config.get' },
    { label: t.features.labels.volume, method: 'volume.get' },
    { label: t.features.labels.media, method: 'media.list' },
    { label: t.features.labels.wifi, method: 'wifi.get' },
    { label: t.features.labels.k1Module, method: 'k1.status' },
    { label: t.features.labels.liquidity, method: 'liquidity.get' },
    { label: t.features.labels.transactions, method: 'transactions.list' },
    { label: t.features.labels.incoming, method: 'incoming.list' },
    { label: t.features.labels.softwareUpdates, method: 'software.get' },
    { label: t.features.labels.appLog, method: 'diagnostics.logcat' },
    { label: t.features.labels.crashes, method: 'diagnostics.crashes' },
    { label: t.features.labels.walletReset, method: 'wallet.reset.request' },
  ]

  function lastSeen(admin: NostrAdminDto): string {
    if (admin.lastSeenAt == null) return t.admins.neverSeen
    return t.admins.lastSeen(formatAgo(Date.now() - admin.lastSeenAt))
  }

  const portalMismatch =
    status?.portalUrl && status.portalUrl.replace(/\/+$/, '') !== window.location.origin

  return (
    <>
      <h2 className="section-title">{t.sectionTitle}</h2>

      {!status && (checking ? <LoadingNotice what={t.waitingForStatus} /> : <NoResponseNotice onRetry={() => void ctx.refreshStatus()} />)}

      {portalMismatch && (
        <div className="notice-warn">
          <strong>{t.portalMismatch.strong}</strong> {t.portalMismatch.rest(status?.portalUrl ?? '')}
        </div>
      )}

      <div className="card" style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
        <KioskPhoto size={104} style={{ borderRadius: 10 }} />
        <div style={{ flex: 1, minWidth: 240 }}>
          <h3 className="card-heading" style={{ marginBottom: 6 }}>
            {t.photo.heading}
          </h3>
          <p className="faint" style={{ margin: 0, lineHeight: 1.55, maxWidth: 480 }}>
            {t.photo.desc}
          </p>
        </div>
      </div>

      {status && (
        <>
          <div className="card">
            <h3 className="card-heading">{t.identity.heading}</h3>
            <div className="fact-row">
              <div className="fact-label">{t.identity.publicKey}</div>
              <div className="mono" style={{ fontSize: 12, wordBreak: 'break-all' }}>{status.npub || npubFromHex(myPubkey)}</div>
            </div>
            <div className="fact-row">
              <div className="fact-label">{t.identity.software}</div>
              <div>{t.identity.softwareValue(status.appVersionName, status.appVersionCode)}</div>
            </div>
            <div className="fact-row">
              <div className="fact-label">{t.identity.remoteManagement}</div>
              <div>
                {status.enabled
                  ? t.identity.enabledConnected(
                      (status.relays ?? []).filter((r) => r.connected).length,
                      (status.relays ?? []).length,
                    )
                  : t.identity.disabledOnKiosk}
              </div>
            </div>
          </div>

          <div className="card">
            <h3 className="card-heading" style={{ marginBottom: 6 }}>
              {t.relays.heading}
            </h3>
            <p className="card-subtext" style={{ margin: '0 0 14px' }}>
              {t.relays.descPrefix} <Link to="/settings/relays">{t.relays.descLinkText}</Link> {t.relays.descSuffix}
            </p>
            <div className="stack" style={{ gap: 8 }}>
              {(status.relays ?? []).length === 0 && <p className="muted" style={{ margin: 0 }}>{t.relays.none}</p>}
              {(status.relays ?? []).map((relay) => (
                <RelayRow
                  key={relay.url}
                  relay={relay}
                  savedForKiosk={ctx.record.relays.includes(relay.url)}
                  portalDisabled={ctx.knownRelays.some((r) => r.url === relay.url && !r.enabled)}
                  ctx={ctx}
                  t={t}
                />
              ))}
            </div>
          </div>

          <div className="card">
            <h3 className="card-heading" style={{ marginBottom: 6 }}>
              {t.admins.heading}
            </h3>
            <p className="card-subtext" style={{ margin: '0 0 14px' }}>
              {t.admins.desc}
            </p>
            {(status.admins ?? []).length === 0 && <p className="muted" style={{ margin: 0 }}>{t.admins.none}</p>}
            {(status.admins ?? []).map((admin) => (
              <AdminRow key={admin.pubkeyHex} admin={admin} ctx={ctx} t={t} lastSeen={lastSeen} formatAdded={formatAdded} />
            ))}
          </div>

          <div className="card">
            <h3 className="card-heading" style={{ marginBottom: 6 }}>
              {t.features.heading}
            </h3>
            <p className="card-subtext" style={{ margin: '0 0 14px' }}>
              {t.features.desc(status.appVersionName)}
            </p>
            <div className="row" style={{ flexWrap: 'wrap', gap: 7 }}>
              {FEATURES.map((feature) => {
                const supported = (status.supportedMethods ?? []).includes(feature.method)
                return (
                  <span key={feature.method} className={`chip${supported ? '' : ' chip-off'}`}>
                    {feature.label}
                  </span>
                )
              })}
              {FEATURES.some((f) => !(status.supportedMethods ?? []).includes(f.method)) && (
                <span className="faint" style={{ alignSelf: 'center', fontSize: 11.5 }}>
                  {t.features.needsNewerVersion}
                </span>
              )}
            </div>
          </div>

          {status.pendingAdminRequest && (
            <div className="card">
              <h3 className="card-heading">{t.pendingAdminRequest.heading}</h3>
              <p className="muted" style={{ margin: 0 }}>
                <strong>{status.pendingAdminRequest.label || t.admins.unnamed}</strong>{' '}
                <span className="mono" style={{ fontSize: 11 }}>
                  {shortNpub(npubFromHex(status.pendingAdminRequest.pubkeyHex))}
                </span>{' '}
                {t.pendingAdminRequest.waiting}
              </p>
            </div>
          )}

          <p className="faint">
            {t.statusAsOf}{' '}
            {ctx.record.cachedStatusAt ? new Date(ctx.record.cachedStatusAt).toLocaleString() : t.now} ·{' '}
            <button
              type="button"
              className="btn"
              style={{ padding: '5px 12px', fontSize: 11.5 }}
              disabled={checking}
              onClick={() => void ctx.refreshStatus()}
            >
              {checking ? t.checking : t.checkAgain}
            </button>
          </p>
        </>
      )}
    </>
  )
}

type OverviewDict = ReturnType<typeof useT<typeof kioskOverviewDict.en>>

function RelayRow({
  relay,
  savedForKiosk,
  portalDisabled,
  ctx,
  t,
}: {
  relay: RelayStatusDto
  /** Whether this URL is already in the portal's stored relay list for this kiosk. */
  savedForKiosk: boolean
  /** Whether the portal-wide Settings toggle has this relay turned off. */
  portalDisabled: boolean
  ctx: KioskCtx
  t: OverviewDict
}) {
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState(false)

  async function add() {
    setAdding(true)
    try {
      await ctx.addRelay(relay.url)
      setAdded(true)
    } finally {
      setAdding(false)
    }
  }

  return (
    <div className={`relay-row${relay.enabled ? '' : ' disabled'}`}>
      <span className={`dot dot-lg ${relay.connected ? 'dot-green' : 'dot-idle'}`} />
      <span className="mono" style={{ wordBreak: 'break-all' }}>{relay.url}</span>
      <span className="faint" style={{ fontSize: 11 }}>
        {[relay.isDefault ? t.relays.default : null, relay.enabled ? t.relays.enabled : t.relays.disabled, relay.connected ? t.relays.connected : null]
          .filter(Boolean)
          .join(' · ')}
      </span>
      {portalDisabled && (
        <span className="faint" style={{ fontSize: 11, color: 'var(--red-text)' }}>
          {t.relays.offInSettings}
        </span>
      )}
      <span style={{ flex: 1 }} />
      {!savedForKiosk && (
        <button
          type="button"
          className="btn"
          style={{ padding: '5px 12px', fontSize: 11.5 }}
          disabled={adding || added}
          onClick={() => void add()}
        >
          {added ? t.relays.added : adding ? t.relays.adding : t.relays.addToMyRelayList}
        </button>
      )}
    </div>
  )
}

function AdminRow({
  admin,
  ctx,
  t,
  lastSeen,
  formatAdded,
}: {
  admin: NostrAdminDto
  ctx: KioskCtx
  t: OverviewDict
  lastSeen: (admin: NostrAdminDto) => string
  formatAdded: (epochMs: number | null | undefined) => string
}) {
  return (
    <div
      className="row"
      style={{
        gap: 12,
        flexWrap: 'wrap',
        alignItems: 'baseline',
        padding: '9px 0',
        borderBottom: '1px solid var(--border-hairline)',
        fontSize: 13,
      }}
    >
      <strong style={{ minWidth: 130 }}>{admin.label || t.admins.unnamed}</strong>
      <span className="mono" style={{ fontSize: 11, color: 'var(--faint)' }}>
        {shortNpub(npubFromHex(admin.pubkeyHex))}
      </span>
      <span style={{ flex: 1 }} />
      <span className="muted" style={{ fontSize: 12 }}>
        {t.admins.addedRow(formatAdded(admin.addedAt), lastSeen(admin))}
        {admin.pubkeyHex === ctx.operatorPubkeyHex && (
          <span style={{ color: 'var(--blue)', fontWeight: 600 }}>{t.admins.you}</span>
        )}
      </span>
    </div>
  )
}
