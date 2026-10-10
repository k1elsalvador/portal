import { useState } from 'react'
import { useCommandQueue } from '../../app/commandQueue'
import { sendCommand } from '../../lib/commands'
import type { LiquidityDto } from '../../lib/protocol'
import { Pill } from '../../components/kit'
import { formatSats } from '../../lib/format'
import { NotSupportedNotice, TabLoad, WalletNotInitializedNotice, type KioskCtx } from './shared'
import { useKioskLoad, type LoadState } from './useKioskLoad'
import { useT } from '../../lib/i18n/LocaleContext'
import kioskWalletResetDict from '../../lib/i18n/dict/kioskWalletReset'

export function WalletResetTab({ ctx }: { ctx: KioskCtx }) {
  const t = useT(kioskWalletResetDict)
  if (!ctx.supports('wallet.reset.status')) return <NotSupportedNotice feature={t.notSupportedFeature} />
  return <WalletResetTabInner ctx={ctx} />
}

function WalletResetTabInner({ ctx }: { ctx: KioskCtx }) {
  const t = useT(kioskWalletResetDict)
  const status = useKioskLoad(() =>
    sendCommand('wallet.reset.status', undefined, { signer: ctx.signer, kioskPubkeyHex: ctx.pubkeyHex, relays: ctx.relays }),
  )
  // The confirmation input must state the exact balance about to be lost (checked
  // kiosk-side too) -- fetch it so the operator confirms against the real number.
  const liquidity = useKioskLoad<LiquidityDto>(() =>
    ctx.supports('liquidity.get')
      ? sendCommand('liquidity.get', undefined, { signer: ctx.signer, kioskPubkeyHex: ctx.pubkeyHex, relays: ctx.relays })
      : Promise.resolve({ kind: 'error', error: 'liquidity.get not supported by this kiosk' }),
  )
  // `=== false` on purpose, not falsy: a kiosk on older software (before this field existed)
  // omits it, arriving as undefined -- that must not be mistaken for "no wallet" and hide the
  // real Danger Zone controls behind the not-initialized message.
  const walletNotInitialized = liquidity.state.kind === 'ok' && liquidity.state.data.walletInitialized === false

  return (
    <>
      <h2 className="section-title">{t.sectionTitle}</h2>
      <TabLoad state={status.state} reload={status.reload}>
        {(reset) =>
          walletNotInitialized ? (
            <WalletNotInitializedNotice />
          ) : (
            <>
              {reset.state === 'PENDING' && (
                <div className="notice-warn" style={{ maxWidth: 640 }}>
                  <strong>{t.pending.strong}</strong> {t.pending.rest}{' '}
                  <button type="button" className="btn" style={{ padding: '5px 12px', fontSize: 11.5, marginLeft: 6 }} onClick={status.reload}>
                    {t.pending.checkAgain}
                  </button>
                </div>
              )}
              {reset.state === 'DONE' && (
                <div className="card" style={{ maxWidth: 640 }}>
                  <Pill tone="ok" dot>
                    {t.done.pill}
                  </Pill>
                  <p className="muted" style={{ margin: '10px 0 0' }}>
                    {t.done.desc}
                  </p>
                </div>
              )}
              {reset.state === 'NONE' && <RequestCard ctx={ctx} liquidity={liquidity} onRequested={status.reload} />}
            </>
          )
        }
      </TabLoad>
    </>
  )
}

function RequestCard({
  ctx,
  liquidity,
  onRequested,
}: {
  ctx: KioskCtx
  liquidity: { state: LoadState<LiquidityDto> }
  onRequested: () => void
}) {
  const t = useT(kioskWalletResetDict)
  const { trackDeferred } = useCommandQueue()
  const [amountText, setAmountText] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ tone: 'queued' | 'muted' | 'error'; text: string }>()

  const canRequest = ctx.supports('wallet.reset.request')
  // Falls back to the manual-entry path if either balance is missing from the response --
  // never substitute 0 here, the operator is confirming an amount about to be destroyed.
  const lightningSats = liquidity.state.kind === 'ok' ? liquidity.state.data.lightning?.balanceSats : undefined
  const onchainSats = liquidity.state.kind === 'ok' ? liquidity.state.data.onchain?.balanceSats : undefined
  const totalSats = lightningSats != null && onchainSats != null ? lightningSats + onchainSats : undefined

  const parsed = amountText.trim() === '' ? undefined : Number(amountText.trim())
  const amountMatches =
    totalSats === undefined ? parsed !== undefined && Number.isFinite(parsed) : parsed === totalSats
  const emptyWallet = totalSats === 0

  async function request() {
    setBusy(true)
    setMessage(undefined)
    let queueHandle: ReturnType<typeof trackDeferred> | undefined
    const result = await sendCommand(
      'wallet.reset.request',
      { claimedLossSats: emptyWallet ? null : (parsed ?? null) },
      { signer: ctx.signer, kioskPubkeyHex: ctx.pubkeyHex, relays: ctx.relays },
      {
        onDeferred: () => {
          queueHandle = trackDeferred(t.dangerZone.requestButton)
          setMessage({ tone: 'queued', text: t.dangerZone.queuedMessage })
        },
      },
    )
    setBusy(false)
    if (result.kind === 'ok') {
      queueHandle?.succeeded()
      onRequested()
    } else if (result.kind === 'timeout') {
      setMessage({ tone: 'muted', text: t.dangerZone.noAnswerMessage })
    } else {
      queueHandle?.failed(result.error)
      setMessage({ tone: 'error', text: t.dangerZone.rejectedMessage(result.error) })
    }
  }

  return (
    <div className="card" style={{ borderColor: 'var(--red-border)', maxWidth: 640 }}>
      <h3 className="card-heading" style={{ color: 'var(--red)', marginBottom: 12 }}>
        {t.dangerZone.heading}
      </h3>
      <p style={{ margin: '0 0 8px', fontSize: 12.5, color: 'var(--text-soft)', lineHeight: 1.6 }}>
        {t.dangerZone.para1Prefix} <strong>{t.dangerZone.para1Strong}</strong>.
      </p>
      <p style={{ margin: '0 0 16px', fontSize: 12.5, color: 'var(--text-soft)', lineHeight: 1.6 }}>
        {t.dangerZone.para2Prefix} <strong>{t.dangerZone.para2Strong}</strong> {t.dangerZone.para2Suffix}
      </p>

      {!canRequest && (
        <p className="muted" style={{ margin: 0 }}>
          {t.dangerZone.notAvailable}
        </p>
      )}

      {canRequest && (
        <>
          {liquidity.state.kind === 'loading' && (
            <p className="muted" style={{ margin: '0 0 16px' }}>{t.dangerZone.readingBalance}</p>
          )}
          {totalSats !== undefined && !emptyWallet && (
            <div className="notice-danger">{t.dangerZone.currentBalance(formatSats(totalSats))}</div>
          )}
          {totalSats !== undefined && emptyWallet && (
            <p className="muted" style={{ margin: '0 0 16px' }}>
              {t.dangerZone.emptyWallet}
            </p>
          )}
          {totalSats === undefined && liquidity.state.kind !== 'loading' && (
            <div className="notice-danger">{t.dangerZone.couldNotRead}</div>
          )}
          <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
            {!emptyWallet && (
              <input
                className="input mono"
                placeholder={totalSats !== undefined ? String(totalSats) : t.dangerZone.balancePlaceholder}
                value={amountText}
                onChange={(e) => setAmountText(e.target.value)}
                style={{ width: 180, padding: '9px 11px' }}
                aria-label={t.dangerZone.balanceAriaLabel}
              />
            )}
            <button
              type="button"
              className="btn-danger-solid"
              disabled={busy || (!emptyWallet && !amountMatches)}
              onClick={() => void request()}
            >
              {busy ? t.dangerZone.requesting : t.dangerZone.requestButton}
            </button>
          </div>
          {message && (
            <p className={message.tone === 'error' ? 'error-text' : 'muted'} style={{ margin: '12px 0 0' }}>
              {message.tone === 'queued' ? <span className="notice-queued">{message.text}</span> : message.text}
            </p>
          )}
        </>
      )}
    </div>
  )
}
