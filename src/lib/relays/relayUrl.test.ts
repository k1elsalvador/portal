import { describe, expect, it } from 'vitest'
import { isSecureRelayUrl } from './relayUrl'

describe('isSecureRelayUrl', () => {
  it('accepts wss URLs', () => {
    expect(isSecureRelayUrl('wss://relay.k1.sv')).toBe(true)
    expect(isSecureRelayUrl('  wss://relay.example.com/path?x=1 ')).toBe(true)
  })

  it('rejects plaintext, other schemes, and junk', () => {
    expect(isSecureRelayUrl('ws://relay.k1.sv')).toBe(false)
    expect(isSecureRelayUrl('https://relay.k1.sv')).toBe(false)
    expect(isSecureRelayUrl('relay.k1.sv')).toBe(false)
    expect(isSecureRelayUrl('wss://')).toBe(false)
    expect(isSecureRelayUrl('')).toBe(false)
  })
})
