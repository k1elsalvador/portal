import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useIdentity } from '../app/IdentityContext'
import { cacheKioskStatus, getKiosk, supportsMethod, updateKioskRelays, type KioskRecord } from '../lib/kiosks'
import { filterEnabledRelays, isSecureRelayUrl, listKnownRelays, type RelayRecord } from '../lib/relays'
import { sendCommand } from '../lib/commands'
import { npubFromHex } from '../lib/identity'
import type { NostrStatusDto } from '../lib/protocol'
import { KioskPhoto } from '../components/kit'
import { shortNpub } from '../lib/format'
import { useT } from '../lib/i18n/LocaleContext'
import kioskDetailDict from '../lib/i18n/dict/kioskDetail'
import commonDict from '../lib/i18n/dict/common'
import type { KioskCtx } from './kiosk/shared'
import { OverviewTab } from './kiosk/OverviewTab'
import { ConfigTab } from './kiosk/ConfigTab'
import { MediaTab } from './kiosk/MediaTab'
import { WifiTab } from './kiosk/WifiTab'
import { K1ModuleTab } from './kiosk/K1ModuleTab'
import { LiquidityTab } from './kiosk/LiquidityTab'
import { DataSourcesTab } from './kiosk/DataSourcesTab'
import { TransactionsTab } from './kiosk/TransactionsTab'
import { IncomingTab } from './kiosk/IncomingTab'
import { SoftwareTab } from './kiosk/SoftwareTab'
import { DiagnosticsTab } from './kiosk/DiagnosticsTab'
import { WalletResetTab } from './kiosk/WalletResetTab'

type TabId =
  | 'overview'
  | 'config'
  | 'media'
  | 'wifi'
  | 'k1'
  | 'liquidity'
  | 'dataSources'
  | 'transactions'
  | 'incoming'
  | 'software'
  | 'diagnostics'
  | 'danger'

/** Sidebar entries, each gated on the method a tab can't function without. Diagnostics has no
 * single `requires` -- its two methods are independently optional, so it self-gates internally
 * instead (same reasoning as Overview having no `requires`). Labels are looked up from the
 * translation dict inside the component (a module-level constant can't call `useT`). */
const TABS: { id: TabId; requires?: string }[] = [
  { id: 'transactions', requires: 'transactions.list' },
  { id: 'incoming', requires: 'incoming.list' },
  { id: 'overview' },
  { id: 'config', requires: 'config.get' },
  { id: 'media', requires: 'media.list' },
  { id: 'wifi', requires: 'wifi.get' },
  { id: 'k1', requires: 'k1.status' },
  { id: 'liquidity', requires: 'liquidity.get' },
  { id: 'dataSources', requires: 'status.get' },
  { id: 'software', requires: 'software.get' },
  { id: 'diagnostics' },
  { id: 'danger', requires: 'wallet.reset.status' },
]

export function KioskPage() {
  const { pubkey } = useParams<{ pubkey: string }>()
  const { state } = useIdentity()
  const [searchParams, setSearchParams] = useSearchParams()
  const [kiosk, setKiosk] = useState<KioskRecord>()
  const t = useT(kioskDetailDict)
  const tCommon = useT(commonDict)
  const tabLabel: Record<TabId, string> = {
    overview: t.tabs.overview,
    config: t.tabs.config,
    media: t.tabs.media,
    wifi: t.tabs.wifi,
    k1: t.tabs.k1Module,
    liquidity: t.tabs.liquidity,
    dataSources: t.tabs.dataSources,
    transactions: t.tabs.transactions,
    incoming: t.tabs.incoming,
    software: t.tabs.software,
    diagnostics: t.tabs.diagnostics,
    danger: t.tabs.walletReset,
  }
  // Undefined (not []) until the first load resolves -- an empty array here would be
  // indistinguishable from "every relay is known and disabled" and get treated as zero relays to
  // send over. Every tab's first command fires as soon as `ctx` exists, so `ctx` construction
  // below is deliberately gated on this too: no tab gets a chance to send anything against a
  // relay list that just hasn't loaded yet. (Same race that hit DashboardPage's fleet check --
  // see the comment there.)
  const [knownRelays, setKnownRelays] = useState<RelayRecord[]>()
  const [menuOpen, setMenuOpen] = useState(false)
  const [checking, setChecking] = useState(false)

  const rawTab = searchParams.get('tab')
  // Transactions is the landing tab; a kiosk known not to support it (older app version) lands on
  // Overview instead, which every kiosk has.
  const defaultTab: TabId = !kiosk || supportsMethod(kiosk, 'transactions.list') ? 'transactions' : 'overview'
  const tab: TabId = TABS.some((entry) => entry.id === rawTab) ? (rawTab as TabId) : defaultTab

  useEffect(() => {
    if (pubkey) void getKiosk(pubkey).then(setKiosk)
  }, [pubkey])

  // Settings → Advanced → Relays is a separate page, so this only reflects toggles made before
  // this page loaded -- consistent with how a kiosk's own label/relay edits already don't live-
  // sync across open tabs elsewhere in this app.
  useEffect(() => {
    void listKnownRelays().then(setKnownRelays)
  }, [])

  const signer = state.status === 'unlocked' ? state.signer : undefined
  const operatorPubkeyHex = state.status === 'unlocked' ? state.pubkeyHex : undefined

  const refreshStatus = useCallback(async () => {
    if (!signer || !pubkey) return
    const record = await getKiosk(pubkey)
    if (!record) return
    const known = await listKnownRelays()
    setKnownRelays(known)
    setChecking(true)
    try {
      const result = await sendCommand(
        'nostr.status',
        undefined,
        { signer, kioskPubkeyHex: pubkey, relays: filterEnabledRelays(record.relays, known) },
        { timeoutMs: 15_000 },
      )
      if (result.kind === 'ok') {
        await cacheKioskStatus(pubkey, result.result)
        setKiosk(await getKiosk(pubkey))
      }
    } finally {
      setChecking(false)
    }
  }, [signer, pubkey])

  // A fresh nostr.status on entry keeps the header state and capability gating current.
  useEffect(() => {
    void refreshStatus()
  }, [refreshStatus])

  const status = kiosk?.cachedStatus as NostrStatusDto | undefined

  const addRelay = useCallback(
    async (url: string) => {
      if (!pubkey) return
      const record = await getKiosk(pubkey)
      if (!record || record.relays.includes(url) || !isSecureRelayUrl(url)) return
      await updateKioskRelays(pubkey, [...record.relays, url])
      setKiosk(await getKiosk(pubkey))
      setKnownRelays(await listKnownRelays())
    },
    [pubkey],
  )

  // Per-kiosk: this kiosk's own relays minus any switched off, never a shared pool.
  const effectiveRelays = useMemo(
    () => filterEnabledRelays(kiosk?.relays ?? [], knownRelays ?? []),
    [kiosk, knownRelays],
  )

  const ctx = useMemo<KioskCtx | undefined>(() => {
    if (!signer || !operatorPubkeyHex || !pubkey || !kiosk || !knownRelays) return undefined
    return {
      signer,
      operatorPubkeyHex,
      pubkeyHex: pubkey,
      relays: effectiveRelays,
      record: kiosk,
      knownRelays,
      status,
      supports: (method: string) => supportsMethod(kiosk, method),
      refreshStatus,
      addRelay,
    }
  }, [signer, operatorPubkeyHex, pubkey, kiosk, knownRelays, effectiveRelays, status, refreshStatus, addRelay])

  if (state.status !== 'unlocked' || !pubkey) return null
  if (!kiosk || !ctx) {
    return (
      <div className="page">
        <p className="muted">{tCommon.loading}</p>
      </div>
    )
  }

  const npub = npubFromHex(kiosk.pubkeyHex)
  const currentLabel = tabLabel[tab] ?? tabLabel.overview

  const selectTab = (id: TabId) => {
    setMenuOpen(false)
    setSearchParams(id === defaultTab ? {} : { tab: id }, { replace: false })
  }

  const statusLine = status ? (
    <div
      className="row"
      style={{ gap: 6, marginTop: 9, fontSize: 11, fontWeight: 600, color: status.enabled ? '#7edda4' : 'var(--side-text-dim)' }}
    >
      <span className={`dot ${checking ? 'dot-gray dot-pulse' : status.connected ? 'dot-green' : 'dot-idle'}`} />
      {checking ? t.checking : `${status.connected ? t.responding : t.lastKnown} · ${status.appVersionName}`}
    </div>
  ) : (
    <div className="row" style={{ gap: 6, marginTop: 9, fontSize: 11, fontWeight: 600, color: 'var(--side-text-dim)' }}>
      <span className={`dot ${checking ? 'dot-gray dot-pulse' : 'dot-idle'}`} />
      {checking ? t.checking : t.noResponseYet}
    </div>
  )

  const navLinks = TABS.map((entry) => {
    const supported = entry.requires === undefined || ctx.supports(entry.requires)
    return (
      <button
        key={entry.id}
        type="button"
        className={`side-link${tab === entry.id ? ' active' : ''}`}
        disabled={!supported}
        title={supported ? undefined : t.notSupportedTitle}
        onClick={() => selectTab(entry.id)}
      >
        {tabLabel[entry.id]}
      </button>
    )
  })

  return (
    <div className="detail-layout">
      <nav className="detail-side">
        <Link to="/" className="detail-side-back">
          {t.allKiosks}
        </Link>
        <div className="detail-side-head">
          <KioskPhoto size={56} style={{ marginBottom: 10, display: 'block' }} />
          <div style={{ fontSize: 14, fontWeight: 700, color: '#fff' }}>{kiosk.label}</div>
          <div className="mono" style={{ fontSize: 10.5, color: 'var(--side-text-dim)', marginTop: 3 }}>
            {shortNpub(npub)}
          </div>
          {statusLine}
        </div>
        <div className="detail-side-nav">{navLinks}</div>
      </nav>

      <div style={{ minWidth: 0 }}>
        <div className="detail-tabstrip">
          <div className="detail-tabstrip-bar">
            <button
              type="button"
              className="detail-tabstrip-menu-btn"
              aria-label={t.sectionsAriaLabel}
              onClick={() => setMenuOpen((v) => !v)}
            >
              ☰
            </button>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>{kiosk.label}</div>
              <div style={{ fontSize: 11, color: 'var(--side-text-dim)' }}>{currentLabel}</div>
            </div>
            <Link to="/" style={{ fontSize: 12, color: 'var(--side-text-dim)', whiteSpace: 'nowrap' }}>
              {t.allKiosks}
            </Link>
          </div>
          {menuOpen && <div className="detail-tabstrip-nav">{navLinks}</div>}
        </div>

        <main className="detail-main">
          {effectiveRelays.length === 0 && (
            <div className="notice-warn">
              <strong>{t.noRelaysEnabledTitle}</strong>
              {t.noRelaysEnabledBodyPrefix}
              <Link to="/settings/relays">{t.noRelaysEnabledLink}</Link>
              {t.noRelaysEnabledBodySuffix}
            </div>
          )}
          {tab === 'overview' && <OverviewTab ctx={ctx} checking={checking} />}
          {tab === 'config' && <ConfigTab ctx={ctx} />}
          {tab === 'media' && <MediaTab ctx={ctx} />}
          {tab === 'wifi' && <WifiTab ctx={ctx} />}
          {tab === 'k1' && <K1ModuleTab ctx={ctx} />}
          {tab === 'liquidity' && <LiquidityTab ctx={ctx} />}
          {tab === 'dataSources' && <DataSourcesTab ctx={ctx} />}
          {tab === 'transactions' && <TransactionsTab ctx={ctx} />}
          {tab === 'incoming' && <IncomingTab ctx={ctx} />}
          {tab === 'software' && <SoftwareTab ctx={ctx} />}
          {tab === 'diagnostics' && <DiagnosticsTab ctx={ctx} />}
          {tab === 'danger' && <WalletResetTab ctx={ctx} />}
        </main>
      </div>
    </div>
  )
}
