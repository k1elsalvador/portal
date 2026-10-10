import { describe, expect, it } from 'vitest'
import { IDENTITY_AVATAR_PALETTE, identityAvatarColor, identityAvatarLetters } from './avatar'

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

describe('identity avatar', () => {
  it('uses the last two characters of the npub as letters', () => {
    expect(identityAvatarLetters('npub1e94k7v2m9x0q4h5cj8w3z6n7r2ldfa0u5t8s3gy4e6xk9c2wvh7qp8py')).toBe('py')
  })

  it('picks the color from the first byte of the pubkey, modulo the palette size', () => {
    expect(identityAvatarColor('00' + '0'.repeat(62))).toBe(IDENTITY_AVATAR_PALETTE[0])
    expect(identityAvatarColor('a3' + '0'.repeat(62))).toBe(IDENTITY_AVATAR_PALETTE[0xa3 % 8])
    expect(identityAvatarColor('ff' + '0'.repeat(62))).toBe(IDENTITY_AVATAR_PALETTE[7])
  })

  it('keeps white letters readable on every palette color', () => {
    for (const color of IDENTITY_AVATAR_PALETTE) {
      expect(1.05 / (luminance(color) + 0.05)).toBeGreaterThanOrEqual(4.5)
    }
  })
})
