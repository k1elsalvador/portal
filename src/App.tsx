import type { ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useIdentity } from './app/IdentityContext'
import { ToastStack } from './app/CommandQueueContext'
import { TopBar } from './components/TopBar'
import { useT } from './lib/i18n/LocaleContext'
import commonDict from './lib/i18n/dict/common'
import { OnboardingPage } from './routes/OnboardingPage'
import { DashboardPage } from './routes/DashboardPage'
import { AddKioskPage } from './routes/AddKioskPage'
import { KioskPage } from './routes/KioskPage'
import { OperatorIdentityPage } from './routes/OperatorIdentityPage'
import { RelaysPage } from './routes/RelaysPage'
import { AboutPage } from './routes/AboutPage'
import { EnrollPage } from './routes/EnrollPage'

function RequireIdentity({ children }: { children: ReactNode }) {
  const { state } = useIdentity()
  const t = useT(commonDict)
  if (state.status === 'loading') {
    return (
      <div className="page">
        <p className="muted">{t.loading}</p>
      </div>
    )
  }
  if (state.status !== 'unlocked') return <Navigate to="/onboarding" replace />
  return <>{children}</>
}

function App() {
  return (
    <>
      <TopBar />
      <Routes>
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/enroll" element={<EnrollPage />} />
        <Route
          path="/"
          element={
            <RequireIdentity>
              <DashboardPage />
            </RequireIdentity>
          }
        />
        <Route
          path="/add-kiosk"
          element={
            <RequireIdentity>
              <AddKioskPage />
            </RequireIdentity>
          }
        />
        <Route
          path="/kiosk/:pubkey"
          element={
            <RequireIdentity>
              <KioskPage />
            </RequireIdentity>
          }
        />
        <Route
          path="/settings"
          element={
            <RequireIdentity>
              <OperatorIdentityPage />
            </RequireIdentity>
          }
        />
        <Route
          path="/settings/relays"
          element={
            <RequireIdentity>
              <RelaysPage />
            </RequireIdentity>
          }
        />
        <Route
          path="/settings/about"
          element={
            <RequireIdentity>
              <AboutPage />
            </RequireIdentity>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ToastStack />
    </>
  )
}

export default App
