import { generateSecretKey, verifyEvent } from 'nostr-tools'
import { describe, expect, it } from 'vitest'
import { createLocalKeySigner } from '../identity/localKeySigner'
import { PAIRING_REQUEST_KIND } from '../protocol/kinds'
import { buildPairingRequestEvent } from './pairingRequest'

describe('buildPairingRequestEvent', () => {
  it('builds a signed, plaintext, correctly-tagged pairing request', async () => {
    const signer = createLocalKeySigner(generateSecretKey())
    const kioskPubkey = 'a'.repeat(64)

    const event = await buildPairingRequestEvent(signer, kioskPubkey, "Jane's phone")

    expect(event.kind).toBe(PAIRING_REQUEST_KIND)
    expect(verifyEvent(event)).toBe(true)
    expect(event.tags).toContainEqual(['p', kioskPubkey])
    expect(JSON.parse(event.content)).toEqual({ label: "Jane's phone" })

    const expirationTag = event.tags.find((t) => t[0] === 'expiration')
    expect(expirationTag).toBeDefined()
    expect(Number(expirationTag![1])).toBeGreaterThan(event.created_at)
  })

  it('omits label from content when not given', async () => {
    const signer = createLocalKeySigner(generateSecretKey())
    const event = await buildPairingRequestEvent(signer, 'b'.repeat(64))
    expect(JSON.parse(event.content)).toEqual({})
  })
})
