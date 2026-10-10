import { useEffect, useState } from 'react'
import { sendCommand } from '../../lib/commands'
import type { LiquidityDto } from '../../lib/protocol'
import { QrCode } from '../../components/QrCode'
import { formatSats } from '../../lib/format'
import { NotSupportedNotice, TabLoad, WalletNotInitializedNotice, type KioskCtx } from './shared'
import { useKioskLoad } from './useKioskLoad'
import { useT } from '../../lib/i18n/LocaleContext'
import kioskLiquidityDict from '../../lib/i18n/dict/kioskLiquidity'

export function LiquidityTab({ ctx }: { ctx: KioskCtx }) {
  const t = useT(kioskLiquidityDict)
  if (!ctx.supports('liquidity.get')) return <NotSupportedNotice feature={t.notSupportedFeature} />
  return <LiquidityTabInner ctx={ctx} />
}

function LiquidityTabInner({ ctx }: { ctx: KioskCtx }) {
  const t = useT(kioskLiquidityDict)
  const { state, reload, setData } = useKioskLoad(() =>
    sendCommand('liquidity.get', undefined, { signer: ctx.signer, kioskPubkeyHex: ctx.pubkeyHex, relays: ctx.relays }),
  )

  // While an on-chain rescan is running, poll so the progress fields keep moving --
  // otherwise a long scan is indistinguishable from a stall. Nullish check on purpose:
  // an idle kiosk may omit the field entirely (undefined), which must not read as scanning.
  // Gated on walletInitialized too: with no wallet, there's nothing to scan or watch. Checked
  // against `=== false`, not falsy -- a kiosk on older software omits walletInitialized entirely
  // (undefined), and that must read as "unknown, assume a wallet exists" rather than "no wallet".
  const scanning = state.kind === 'ok' && state.data.walletInitialized !== false && state.data.onchainScanProgress != null
  useEffect(() => {
    if (!scanning) return
    const interval = setInterval(reload, 7_000)
    return () => clearInterval(interval)
  }, [scanning, reload])

  return (
    <>
      <h2 className="section-title">{t.sectionTitle}</h2>
      <TabLoad state={state} reload={reload}>
        {(data) =>
          // `=== false` on purpose, not falsy: a kiosk on older software (before this field
          // existed) simply omits it, arriving as undefined -- that must not be mistaken for "no
          // wallet" and hide a real, populated wallet behind the not-initialized message.
          data.walletInitialized !== false ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14 }}>
              <BalanceCard
                title={t.lightningTitle}
                titleColor="var(--orange-text)"
                balanceSats={data.lightning?.balanceSats}
                address={data.lightning?.address}
                addressNote={t.lightningAddressNote}
                noAddressText={t.noAddress(t.lightningTitle)}
              >
                <LightningResyncRow ctx={ctx} setData={setData} />
              </BalanceCard>
              <BalanceCard
                title={t.onchainTitle}
                titleColor="var(--blue-chip-text)"
                balanceSats={data.onchain?.balanceSats}
                address={data.onchain?.address}
                addressNote={t.onchainAddressNote}
                noAddressText={t.noAddress(t.onchainTitle)}
              >
                <RescanRow ctx={ctx} data={data} reload={reload} />
              </BalanceCard>
            </div>
          ) : (
            <WalletNotInitializedNotice />
          )
        }
      </TabLoad>
    </>
  )
}

function BalanceCard({
  title,
  titleColor,
  balanceSats,
  address,
  addressNote,
  noAddressText,
  children,
}: {
  title: string
  titleColor: string
  balanceSats: number | undefined
  address: string | null | undefined
  addressNote: string
  noAddressText: string
  children?: React.ReactNode
}) {
  return (
    <div className="card" style={{ marginBottom: 0 }}>
      <h3 className="card-heading" style={{ marginBottom: 4, color: titleColor }}>
        {title}
      </h3>
      <div style={{ fontSize: 24, fontWeight: 700, margin: '6px 0 2px' }}>
        {formatSats(balanceSats)} <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--faint)' }}>sats</span>
      </div>
      {address ? (
        <>
          <div className="row" style={{ margin: '14px 0 10px', gap: 14, alignItems: 'center' }}>
            <div style={{ flexShrink: 0, border: '1px solid var(--border)', borderRadius: 6, padding: 6, background: '#fff' }}>
              <QrCode value={address} size={92} />
            </div>
            <p className="faint" style={{ margin: 0, fontSize: 11.5, lineHeight: 1.55 }}>{addressNote}</p>
          </div>
          <div className="mono-box mono-box-bordered">{address}</div>
        </>
      ) : (
        <p className="faint" style={{ margin: '14px 0 0' }}>{noAddressText}</p>
      )}
      {children}
    </div>
  )
}

function RescanRow({ ctx, data, reload }: { ctx: KioskCtx; data: LiquidityDto; reload: () => void }) {
  const t = useT(kioskLiquidityDict)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ tone: 'ok' | 'muted' | 'error'; text: string }>()

  const canRescan = ctx.supports('liquidity.rescan')
  const scanning = data.onchainScanProgress != null

  async function rescan() {
    setBusy(true)
    setMessage(undefined)
    const result = await sendCommand('liquidity.rescan', undefined, {
      signer: ctx.signer,
      kioskPubkeyHex: ctx.pubkeyHex,
      relays: ctx.relays,
    })
    setBusy(false)
    if (result.kind === 'ok') {
      setMessage({ tone: 'ok', text: t.rescan.startedMessage })
      reload()
    } else if (result.kind === 'timeout') {
      setMessage({ tone: 'muted', text: t.rescan.noAnswerMessage })
    } else {
      setMessage({ tone: 'error', text: t.rescan.rejectedMessage(result.error) })
    }
  }

  return (
    <div style={{ marginTop: 14 }}>
      {scanning ? (
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <span className="dot dot-gold dot-pulse" />
          {/* onchainScanProgress is a cumulative address count (per the contract schema), not a % */}
          <span className="muted">
            {t.rescan.inProgress(formatSats(data.onchainScanProgress ?? 0))}
            {data.onchainRetryAttempt != null && t.rescan.retry(data.onchainRetryAttempt)}
            {data.onchainRetryRemainingMs != null && t.rescan.nextAttempt(Math.ceil(data.onchainRetryRemainingMs / 1000))}
          </span>
        </div>
      ) : (
        canRescan && (
          <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
            <button type="button" className="btn" disabled={busy} onClick={() => void rescan()}>
              {busy ? t.rescan.starting : t.rescan.fullRescan}
            </button>
            <span className="faint" style={{ fontSize: 11.5 }}>
              {t.rescan.note}
            </span>
          </div>
        )
      )}
      {message && (
        <p className={message.tone === 'ok' ? 'ok-text' : message.tone === 'error' ? 'error-text' : 'muted'} style={{ margin: '10px 0 0' }}>
          {message.text}
        </p>
      )}
    </div>
  )
}

/**
 * `liquidity.lightning.resync` forces a real network check instead of the cached read
 * `liquidity.get` normally returns -- a single fast call, not a scan, so unlike `RescanRow` above
 * there's no progress/retry state to poll for. On success the result is applied straight to the
 * tab's loaded data (`setData`) rather than triggering a full `reload()` -- the response already
 * is the fresh `LiquidityDto`, so a second round-trip would be redundant.
 */
function LightningResyncRow({ ctx, setData }: { ctx: KioskCtx; setData: (data: LiquidityDto) => void }) {
  const t = useT(kioskLiquidityDict)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ tone: 'ok' | 'muted' | 'error'; text: string }>()

  if (!ctx.supports('liquidity.lightning.resync')) return null

  async function resync() {
    setBusy(true)
    setMessage(undefined)
    const result = await sendCommand('liquidity.lightning.resync', undefined, {
      signer: ctx.signer,
      kioskPubkeyHex: ctx.pubkeyHex,
      relays: ctx.relays,
    })
    setBusy(false)
    if (result.kind === 'ok') {
      setMessage({ tone: 'ok', text: t.resync.doneMessage })
      setData(result.result)
    } else if (result.kind === 'timeout') {
      setMessage({ tone: 'muted', text: t.resync.noAnswerMessage })
    } else {
      setMessage({ tone: 'error', text: t.resync.rejectedMessage(result.error) })
    }
  }

  return (
    <div style={{ marginTop: 14 }}>
      <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
        <button type="button" className="btn" disabled={busy} onClick={() => void resync()}>
          {busy ? t.resync.starting : t.resync.resyncBalance}
        </button>
        <span className="faint" style={{ fontSize: 11.5 }}>
          {t.resync.note}
        </span>
      </div>
      {message && (
        <p className={message.tone === 'ok' ? 'ok-text' : message.tone === 'error' ? 'error-text' : 'muted'} style={{ margin: '10px 0 0' }}>
          {message.text}
        </p>
      )}
    </div>
  )
}
