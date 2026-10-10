import { createContext, useContext, useState, type ReactNode } from 'react'

export type Locale = 'en' | 'es'

export const LOCALES: Locale[] = ['en', 'es']
export const LOCALE_LABELS: Record<Locale, string> = { en: 'English', es: 'Español' }

const STORAGE_KEY = 'k1-portal-locale'

interface LocaleContextValue {
  locale: Locale
  setLocale: (locale: Locale) => void
}

const LocaleContext = createContext<LocaleContextValue | undefined>(undefined)

function readStoredLocale(): Locale {
  const stored = localStorage.getItem(STORAGE_KEY)
  return stored === 'es' ? 'es' : 'en'
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(readStoredLocale)

  function setLocale(next: Locale) {
    setLocaleState(next)
    localStorage.setItem(STORAGE_KEY, next)
  }

  return <LocaleContext.Provider value={{ locale, setLocale }}>{children}</LocaleContext.Provider>
}

/**
 * Per-screen translation hook: each file that needs strings defines its own
 * `{ en, es }` dictionary map (see src/lib/i18n/en/*.ts + es/*.ts) and calls
 * `useT(dict)` to get the current locale's copy of it. Both locales are always
 * statically imported (never fetched), so switching languages never produces a
 * network request -- see index.html's asset-preload comment for why that
 * property matters in this app.
 */
export function useT<T>(dict: Record<Locale, T>): T {
  const { locale } = useLocale()
  return dict[locale]
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext)
  if (!ctx) throw new Error('useLocale must be used within LocaleProvider')
  return ctx
}
