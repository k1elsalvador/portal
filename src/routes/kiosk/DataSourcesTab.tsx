import { sendCommand } from '../../lib/commands'
import { formatAgo } from '../../lib/format'
import { NotSupportedNotice, TabLoad, type KioskCtx } from './shared'
import { useKioskLoad } from './useKioskLoad'
import { useT } from '../../lib/i18n/LocaleContext'
import dict from '../../lib/i18n/dict/kioskDataSources'

export function DataSourcesTab({ ctx }: { ctx: KioskCtx }) {
  const t = useT(dict)
  if (!ctx.supports('status.get')) return <NotSupportedNotice feature={t.featureName} />
  return <DataSourcesTabInner ctx={ctx} />
}

function DataSourcesTabInner({ ctx }: { ctx: KioskCtx }) {
  const t = useT(dict)
  const { state, reload } = useKioskLoad(() =>
    sendCommand('status.get', undefined, { signer: ctx.signer, kioskPubkeyHex: ctx.pubkeyHex, relays: ctx.relays }),
  )

  return (
    <>
      <h2 className="section-title">{t.title}</h2>
      <TabLoad state={state} reload={reload}>
        {(status) => (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
              <div className="card" style={{ marginBottom: 0 }}>
                <h3 className="card-heading">{t.price.heading}</h3>
                {/* Null only means "never successfully read since the kiosk last started" -- not
                    the same as a stale-but-once-successful reading, which still shows a value. */}
                {status.price ? (
                  <>
                    <div className="fact-row">
                      <div className="fact-label" style={{ width: 130 }}>{t.price.rate}</div>
                      <div style={{ fontWeight: 700 }}>
                        {status.price.rate == null || status.price.currency == null
                          ? '—'
                          : t.price.rateValue(status.price.currency, status.price.rate.toLocaleString('en-US'))}
                      </div>
                    </div>
                    <div className="fact-row">
                      <div className="fact-label" style={{ width: 130 }}>{t.source}</div>
                      <div className="mono" style={{ fontSize: 11.5, wordBreak: 'break-all' }}>{status.price.source}</div>
                    </div>
                    <div className="fact-row">
                      <div className="fact-label" style={{ width: 130 }}>{t.lastRead}</div>
                      <div>{status.price.lastReadAtMs == null ? '—' : formatAgo(Date.now() - status.price.lastReadAtMs)}</div>
                    </div>
                  </>
                ) : (
                  <p className="faint" style={{ margin: 0 }}>{t.price.neverRead}</p>
                )}
              </div>

              <div className="card" style={{ marginBottom: 0 }}>
                <h3 className="card-heading">{t.fee.heading}</h3>
                {status.onchainFee ? (
                  <>
                    <div className="fact-row">
                      <div className="fact-label" style={{ width: 130 }}>{t.fee.rate}</div>
                      <div style={{ fontWeight: 700 }}>
                        {status.onchainFee.satPerVbyte == null ? '—' : t.fee.satPerVbyte(status.onchainFee.satPerVbyte.toLocaleString('en-US'))}
                      </div>
                    </div>
                    <div className="fact-row">
                      <div className="fact-label" style={{ width: 130 }}>{t.source}</div>
                      <div>{status.onchainFee.source ?? '—'}</div>
                    </div>
                    <div className="fact-row">
                      <div className="fact-label" style={{ width: 130 }}>{t.lastRead}</div>
                      <div>{status.onchainFee.lastReadAtMs == null ? '—' : formatAgo(Date.now() - status.onchainFee.lastReadAtMs)}</div>
                    </div>
                  </>
                ) : (
                  <p className="faint" style={{ margin: 0 }}>{t.fee.neverRead}</p>
                )}
              </div>

              <div className="card" style={{ marginBottom: 0 }}>
                <h3 className="card-heading">{t.update.heading}</h3>
                <div className="fact-row">
                  <div className="fact-label" style={{ width: 130 }}>{t.source}</div>
                  <div className="mono" style={{ fontSize: 11.5, wordBreak: 'break-all' }}>{status.update.source}</div>
                </div>
                <div className="fact-row">
                  <div className="fact-label" style={{ width: 130 }}>{t.update.installed}</div>
                  <div>{status.update.currentVersionCode}</div>
                </div>
                <div className="fact-row">
                  <div className="fact-label" style={{ width: 130 }}>{t.update.latestFound}</div>
                  <div style={{ fontWeight: 700 }}>{status.update.latestVersionCode ?? t.update.notCheckedYet}</div>
                </div>
                <div className="fact-row">
                  <div className="fact-label" style={{ width: 130 }}>{t.update.lastChecked}</div>
                  <div>{status.update.lastCheckedAtMs == null ? '—' : formatAgo(Date.now() - status.update.lastCheckedAtMs)}</div>
                </div>
                {status.update.latestVersionCode != null && status.update.latestVersionCode > status.update.currentVersionCode && (
                  <p className="ok-text" style={{ margin: '10px 0 0', fontSize: 12.5 }}>{t.update.updateAvailable}</p>
                )}
              </div>
            </div>
            <p className="faint" style={{ margin: '14px 0 0' }}>{t.footerNote}</p>
          </>
        )}
      </TabLoad>
    </>
  )
}
