import type { Locale } from './i18n/LocaleContext'

/** Portal release marker shown on the About page. Bump by hand when cutting a release. */
export const PORTAL_VERSION = '1.1.01'

/** Written out per locale rather than formatted at render time -- this is a fixed release marker, not a live date. */
export const PORTAL_BUILD_DATE: Record<Locale, string> = {
  en: '29 August 2026',
  es: '29 de agosto de 2026',
}
