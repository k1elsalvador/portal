import { describe, expect, it } from 'vitest'
import {
  ALLOWED_CURRENCY_CODES,
  currencySymbol,
  isAllowedCurrencyCode,
  isIsoCurrencyCode,
  ISO_CURRENCY_CODES,
} from './currencies'

describe('ISO currency codes', () => {
  it('lists only well-formed, unique 3-letter codes', () => {
    for (const code of ISO_CURRENCY_CODES) expect(code).toMatch(/^[A-Z]{3}$/)
    expect(new Set(ISO_CURRENCY_CODES).size).toBe(ISO_CURRENCY_CODES.length)
  })

  it('recognizes members and rejects everything else', () => {
    expect(isIsoCurrencyCode('USD')).toBe(true)
    expect(isIsoCurrencyCode('EUR')).toBe(true)
    expect(isIsoCurrencyCode('usd')).toBe(false)
    expect(isIsoCurrencyCode('BTC')).toBe(false)
    expect(isIsoCurrencyCode('')).toBe(false)
  })
})

describe('currencySymbol', () => {
  it('resolves common symbols', () => {
    expect(currencySymbol('USD')).toBe('$')
    expect(currencySymbol('EUR')).toBe('€')
    expect(currencySymbol('JPY')).toBe('¥')
    expect(currencySymbol('GBP')).toBe('£')
  })

  it('never exceeds the kiosk field cap of 3 characters', () => {
    for (const code of ISO_CURRENCY_CODES) {
      expect(currencySymbol(code).length).toBeLessThanOrEqual(3)
    }
  })

  it('falls back to the code itself on invalid input', () => {
    expect(currencySymbol('NOPE')).toBe('NOPE')
  })

  it('resolves BOB2 to its fixed symbol without hitting Intl (which would throw on a 4-letter code)', () => {
    expect(currencySymbol('BOB2')).toBe('Bs.')
  })
})

describe('allowed currency codes (ISO + custom)', () => {
  it('includes BOB2 alongside every ISO code, with no duplicates', () => {
    expect(ALLOWED_CURRENCY_CODES).toContain('BOB2')
    for (const code of ISO_CURRENCY_CODES) expect(ALLOWED_CURRENCY_CODES).toContain(code)
    expect(new Set(ALLOWED_CURRENCY_CODES).size).toBe(ALLOWED_CURRENCY_CODES.length)
  })

  it('recognizes BOB2 as allowed but not as ISO', () => {
    expect(isAllowedCurrencyCode('BOB2')).toBe(true)
    expect(isIsoCurrencyCode('BOB2')).toBe(false)
  })

  it('never exceeds the kiosk field cap of 3 characters for any allowed code\'s symbol', () => {
    for (const code of ALLOWED_CURRENCY_CODES) {
      expect(currencySymbol(code).length).toBeLessThanOrEqual(3)
    }
  })
})
