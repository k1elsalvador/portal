import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
// Self-hosted Montserrat (brand typeface) -- see fonts.css for why this isn't the
// @fontsource/montserrat package's default import.
import './fonts.css'
import './index.css'
import App from './App.tsx'
import { IdentityProvider } from './app/IdentityContext'
import { CommandQueueProvider } from './app/CommandQueueContext'
import { LocaleProvider } from './lib/i18n/LocaleContext'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <LocaleProvider>
        <IdentityProvider>
          <CommandQueueProvider>
            <App />
          </CommandQueueProvider>
        </IdentityProvider>
      </LocaleProvider>
    </BrowserRouter>
  </StrictMode>,
)
