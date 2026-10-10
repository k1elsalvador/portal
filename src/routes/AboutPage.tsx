import { useIdentity } from '../app/IdentityContext'
import { assetUrl } from '../lib/assetUrl'
import { PORTAL_VERSION, PORTAL_BUILD_DATE } from '../lib/version'
import { useLocale, useT } from '../lib/i18n/LocaleContext'
import aboutDict from '../lib/i18n/dict/about'

// Content lifted as-is from docs/About K1 Portal.md; visual treatment matches the About section
// of the design mock.
export function AboutPage() {
  const { state } = useIdentity()
  const { locale } = useLocale()
  const t = useT(aboutDict)
  if (state.status !== 'unlocked') return null

  return (
    <main className="page-narrow">
      <div className="page-narrow-inner" style={{ maxWidth: 680 }}>
        <div style={{ textAlign: 'center', marginBottom: 34 }}>
          <img src={assetUrl('k1-logo.png')} alt="K1" style={{ width: 52, height: 52, borderRadius: 12, marginBottom: 14 }} />
          <h1 style={{ margin: '0 0 10px', fontSize: 24, fontWeight: 700 }}>{t.title}</h1>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <span className="chip mono">v{PORTAL_VERSION}</span>
            <span className="chip chip-neutral">{t.buildBadge(PORTAL_BUILD_DATE[locale])}</span>
          </div>
        </div>

        <div className="card about-card">
          <p>
            {t.intro.p1Pre}
            <strong>{t.intro.p1Strong}</strong>
          </p>
          <p>{t.intro.p2}</p>
          <p style={{ marginBottom: 28 }}>{t.intro.p3}</p>

          <h2>{t.section1.heading}</h2>
          <p>{t.section1.p1}</p>
          <p>{t.section1.p2}</p>
          <p>
            {t.section1.p3Pre}
            <strong>{t.section1.p3Strong}</strong>
            {t.section1.p3Post}
          </p>
          <p>{t.section1.p4}</p>
          <p style={{ marginBottom: 28 }}>
            <strong>{t.section1.p5Strong}</strong>
          </p>

          <h2>{t.section2.heading}</h2>
          <p>
            {t.section2.p1Pre}
            <strong>{t.section2.p1Strong}</strong>
            {t.section2.p1Post}
          </p>
          <p>{t.section2.p2}</p>
          <p>{t.section2.p3}</p>
          <p style={{ marginBottom: 28 }}>
            {t.section2.p4Pre}
            <strong>{t.section2.p4Strong}</strong>
          </p>

          <h2>{t.section3.heading}</h2>
          <p>
            {t.section3.p1Pre}
            <strong>{t.section3.p1Strong}</strong>
            {t.section3.p1Post}
          </p>
          <p>{t.section3.p2}</p>
          <p style={{ marginBottom: 28 }}>{t.section3.p3}</p>

          <h2>{t.section4.heading}</h2>
          <p>{t.section4.p1}</p>
          <p>{t.section4.p2}</p>
          <p style={{ marginBottom: 28 }}>{t.section4.p3}</p>

          <h2>{t.section5.heading}</h2>
          <p>{t.section5.p1}</p>
          <p>{t.section5.p2}</p>
          <p style={{ marginBottom: 24 }}>{t.section5.p3}</p>

          <div className="about-signoff">
            <strong>{t.signoff.line1}</strong>
            <br />
            <strong>{t.signoff.line2}</strong>
          </div>
        </div>
      </div>
    </main>
  )
}
