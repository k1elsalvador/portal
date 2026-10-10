import type { ReactNode } from 'react'
import type { Signer } from '../../lib/identity'
import type { KioskRecord } from '../../lib/kiosks'
import type { NostrStatusDto } from '../../lib/protocol'
import type { RelayRecord } from '../../lib/relays'
import type { LoadState } from './useKioskLoad'
import { useT } from '../../lib/i18n/LocaleContext'
import kioskDetailDict from '../../lib/i18n/dict/kioskDetail'

/** Everything a feature tab needs to talk to its kiosk, passed down from KioskPage. */
export interface KioskCtx {
  signer: Signer
  /** The operator's own pubkey (for "(you)" markers against the kiosk's admin list). */
  operatorPubkeyHex: string
  pubkeyHex: string
  /** `record.relays` filtered down to the ones the portal is currently set to use -- see
   * `knownRelays`/`filterEnabledRelays`. What every tab's own sendCommand calls should send. */
  relays: string[]
  record: KioskRecord
  /** The portal-wide relay enable/disable table (Settings → Advanced → Relays), for tabs that
   * want to show *why* a relay in `record.relays` might not be in `relays` above. */
  knownRelays: RelayRecord[]
  /** Latest known nostr.status (cached or live), if the kiosk has ever responded. */
  status: NostrStatusDto | undefined
  supports(method: string): boolean
  /** Re-runs nostr.status and refreshes the cached record. */
  refreshStatus(): Promise<void>
  /** Appends a relay to this kiosk's stored relay list (no-op if already present) and refreshes it. */
  addRelay(url: string): Promise<void>
}

/** "Still waiting" copy -- waiting is normal, not alarming. */
export function LoadingNotice({ what }: { what?: string }) {
  const t = useT(kioskDetailDict)
  return (
    <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <span className="dot dot-gray dot-pulse" />
      <span className="muted">{t.waitingFor(what ?? t.defaultWaitingWhat)}</span>
    </div>
  )
}

/**
 * The protocol makes offline / Nostr disabled / wrong relay / untrusted deliberately
 * indistinguishable, so this must always read as genuine uncertainty, never a hard error.
 */
export function NoResponseNotice({ onRetry }: { onRetry?: () => void }) {
  const t = useT(kioskDetailDict)
  return (
    <div className="card">
      <p className="muted" style={{ margin: '0 0 10px', lineHeight: 1.55 }}>
        {t.noResponseBody}
      </p>
      {onRetry && (
        <button type="button" className="btn" onClick={onRetry}>
          {t.askAgain}
        </button>
      )}
    </div>
  )
}

export function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const t = useT(kioskDetailDict)
  return (
    <div className="card">
      <p className="error-text" style={{ margin: '0 0 10px' }}>
        {t.errorPrefix(message)}
      </p>
      {onRetry && (
        <button type="button" className="btn" onClick={onRetry}>
          {t.tryAgain}
        </button>
      )}
    </div>
  )
}

/** Uniform wrapper: renders loading / no-response / error states, or the loaded content. */
export function TabLoad<T>({
  state,
  reload,
  children,
}: {
  state: LoadState<T>
  reload: () => void
  children: (data: T) => ReactNode
}) {
  if (state.kind === 'loading') return <LoadingNotice />
  if (state.kind === 'no-response') return <NoResponseNotice onRetry={reload} />
  if (state.kind === 'error') return <ErrorNotice message={state.message} onRetry={reload} />
  return <>{children(state.data)}</>
}

/** Capability-gated tab body: shown when the kiosk's software lacks the feature's methods. */
export function NotSupportedNotice({ feature }: { feature: string }) {
  const t = useT(kioskDetailDict)
  return (
    <div className="card">
      <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
        {t.notSupportedBody(feature)}
      </p>
    </div>
  )
}

/**
 * Shown instead of Liquidity/Wallet-reset content when `LiquidityDto.walletInitialized` is
 * false: a brand-new kiosk whose wallet seed has never been created/restored. Every other
 * liquidity field is a meaningless zero/null in that state -- rendering balances or an active
 * reset control would look like a real (empty) wallet rather than no wallet at all. Wallet setup
 * (create new / restore from seed words) is machine-screen-only, with no Nostr equivalent.
 */
export function WalletNotInitializedNotice() {
  const t = useT(kioskDetailDict)
  return (
    <div className="card">
      <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
        {t.walletNotInitialized}
      </p>
    </div>
  )
}
