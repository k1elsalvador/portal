// Active ISO 4217 currency codes. The kiosk contract stores currency as a free string, but the
// portal restricts *input* to this list (an already-stored non-ISO value still renders — see
// ConfigTab's currency select).
export const ISO_CURRENCY_CODES: readonly string[] = [
  'AED', 'AFN', 'ALL', 'AMD', 'ANG', 'AOA', 'ARS', 'AUD', 'AWG', 'AZN',
  'BAM', 'BBD', 'BDT', 'BGN', 'BHD', 'BIF', 'BMD', 'BND', 'BOB', 'BRL',
  'BSD', 'BTN', 'BWP', 'BYN', 'BZD', 'CAD', 'CDF', 'CHF', 'CLP', 'CNY',
  'COP', 'CRC', 'CUP', 'CVE', 'CZK', 'DJF', 'DKK', 'DOP', 'DZD', 'EGP',
  'ERN', 'ETB', 'EUR', 'FJD', 'FKP', 'GBP', 'GEL', 'GHS', 'GIP', 'GMD',
  'GNF', 'GTQ', 'GYD', 'HKD', 'HNL', 'HTG', 'HUF', 'IDR', 'ILS', 'INR',
  'IQD', 'IRR', 'ISK', 'JMD', 'JOD', 'JPY', 'KES', 'KGS', 'KHR', 'KMF',
  'KPW', 'KRW', 'KWD', 'KYD', 'KZT', 'LAK', 'LBP', 'LKR', 'LRD', 'LSL',
  'LYD', 'MAD', 'MDL', 'MGA', 'MKD', 'MMK', 'MNT', 'MOP', 'MRU', 'MUR',
  'MVR', 'MWK', 'MXN', 'MYR', 'MZN', 'NAD', 'NGN', 'NIO', 'NOK', 'NPR',
  'NZD', 'OMR', 'PAB', 'PEN', 'PGK', 'PHP', 'PKR', 'PLN', 'PYG', 'QAR',
  'RON', 'RSD', 'RUB', 'RWF', 'SAR', 'SBD', 'SCR', 'SDG', 'SEK', 'SGD',
  'SHP', 'SLE', 'SOS', 'SRD', 'SSP', 'STN', 'SVC', 'SYP', 'SZL', 'THB',
  'TJS', 'TMT', 'TND', 'TOP', 'TRY', 'TTD', 'TWD', 'TZS', 'UAH', 'UGX',
  'USD', 'UYU', 'UZS', 'VES', 'VND', 'VUV', 'WST', 'XAF', 'XCD', 'XOF',
  'XPF', 'YER', 'ZAR', 'ZMW', 'ZWG',
]

export function isIsoCurrencyCode(code: string): boolean {
  return ISO_CURRENCY_CODES.includes(code)
}

/**
 * Non-ISO codes the business also prices in, each with a fixed symbol since there's no CLDR/Intl
 * data for a code that isn't real ISO 4217 (Intl.NumberFormat outright throws on one -- it
 * requires exactly 3 letters, which a code like BOB2 also happens to fail).
 */
const CUSTOM_CURRENCIES: Readonly<Record<string, string>> = {
  // Internal code for Bolivian bolivianos priced at the street/parallel market rate, as opposed
  // to BOB (the real ISO code), which floats at Bolivia's official, government-set rate.
  BOB2: 'Bs.',
}

/** Every code the Configuration page's currency select offers: ISO 4217 plus the custom ones above. */
export const ALLOWED_CURRENCY_CODES: readonly string[] = [...ISO_CURRENCY_CODES, ...Object.keys(CUSTOM_CURRENCIES)].sort()

export function isAllowedCurrencyCode(code: string): boolean {
  return ALLOWED_CURRENCY_CODES.includes(code)
}

/**
 * Display symbol for an allowed code. ISO codes are derived from the runtime's own CLDR data
 * (Intl) rather than a hand-maintained table; custom codes use the fixed symbol above. The
 * kiosk's CurrencySymbol field is capped at 3 characters, so anything longer (or any Intl
 * failure) falls back to the code itself.
 */
export function currencySymbol(code: string): string {
  if (code in CUSTOM_CURRENCIES) return CUSTOM_CURRENCIES[code]
  try {
    const parts = new Intl.NumberFormat('en', {
      style: 'currency',
      currency: code,
      currencyDisplay: 'narrowSymbol',
    }).formatToParts(0)
    const symbol = parts.find((part) => part.type === 'currency')?.value ?? code
    return symbol.length <= 3 ? symbol : code
  } catch {
    return code
  }
}
