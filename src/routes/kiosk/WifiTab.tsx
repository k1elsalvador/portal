import { sendCommand } from '../../lib/commands'
import { Dot } from '../../components/kit'
import { NotSupportedNotice, TabLoad, type KioskCtx } from './shared'
import { useKioskLoad } from './useKioskLoad'
import { useT } from '../../lib/i18n/LocaleContext'
import dict from '../../lib/i18n/dict/kioskWifi'

export function WifiTab({ ctx }: { ctx: KioskCtx }) {
  const t = useT(dict)
  if (!ctx.supports('wifi.get')) return <NotSupportedNotice feature={t.featureName} />
  return <WifiTabInner ctx={ctx} />
}

function WifiTabInner({ ctx }: { ctx: KioskCtx }) {
  const { state, reload } = useKioskLoad(() =>
    sendCommand('wifi.get', undefined, { signer: ctx.signer, kioskPubkeyHex: ctx.pubkeyHex, relays: ctx.relays }),
  )
  const t = useT(dict)

  return (
    <>
      <h2 className="section-title">{t.title}</h2>
      <TabLoad state={state} reload={reload}>
        {(wifi) => (
          <div className="card" style={{ maxWidth: 560 }}>
            <h3 className="card-heading">{t.heading}</h3>
            <div className="fact-row">
              <div className="fact-label" style={{ width: 140 }}>{t.ssid}</div>
              <div>{wifi.ssid ?? '—'}</div>
            </div>
            <div className="fact-row">
              <div className="fact-label" style={{ width: 140 }}>{t.ipAddress}</div>
              <div className="mono" style={{ fontSize: 12.5 }}>{wifi.ip ?? '—'}</div>
            </div>
            <div className="fact-row">
              <div className="fact-label" style={{ width: 140 }}>{t.status}</div>
              <div className="row" style={{ gap: 7 }}>
                <Dot color={wifi.connected ? 'green' : 'idle'} />
                {wifi.connected ? t.connected : t.notConnected}
              </div>
            </div>
            <p className="faint" style={{ margin: '14px 0 0' }}>
              {t.footerNote}
            </p>
          </div>
        )}
      </TabLoad>
    </>
  )
}
