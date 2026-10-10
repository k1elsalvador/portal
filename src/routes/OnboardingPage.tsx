import { Navigate } from 'react-router-dom'
import { useIdentity } from '../app/IdentityContext'
import { IdentitySetupForm } from '../components/IdentitySetupForm'
import { useT } from '../lib/i18n/LocaleContext'
import onboardingDict from '../lib/i18n/dict/onboarding'

export function OnboardingPage() {
  const { state } = useIdentity()
  const t = useT(onboardingDict)

  // Once unlocked (e.g. right after submitting the unlock/create/import form),
  // there's nothing left to do here -- move on rather than re-rendering the same form.
  if (state.status === 'unlocked') return <Navigate to="/" replace />

  return (
    <main className="page-narrow">
      <div className="page-narrow-inner">
        {state.status !== 'locked' && (
          <>
            <h1 className="page-title" style={{ textAlign: 'center', marginBottom: 8 }}>
              {t.title}
            </h1>
            <p className="muted" style={{ margin: '0 0 24px', lineHeight: 1.6, textAlign: 'center' }}>
              {t.subtitle}
            </p>
          </>
        )}
        <IdentitySetupForm />
      </div>
    </main>
  )
}
