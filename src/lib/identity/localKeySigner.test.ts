import { generateSecretKey, verifyEvent } from 'nostr-tools'
import { describe, expect, it } from 'vitest'
import { createLocalKeySigner, decodeNsec, encodeNsec, npubFromHex } from './localKeySigner'

describe('createLocalKeySigner', () => {
  it('signs events that verify against its own pubkey', async () => {
    const secretKey = generateSecretKey()
    const signer = createLocalKeySigner(secretKey)
    const pubkey = await signer.getPublicKey()

    const signed = await signer.signEvent({ kind: 1, tags: [], content: 'hello', created_at: 0 })

    expect(signed.pubkey).toBe(pubkey)
    expect(verifyEvent(signed)).toBe(true)
  })

  it('round-trips NIP-44 encryption between two independent signers', async () => {
    const alice = createLocalKeySigner(generateSecretKey())
    const bob = createLocalKeySigner(generateSecretKey())
    const bobPubkey = await bob.getPublicKey()
    const alicePubkey = await alice.getPublicKey()

    const ciphertext = await alice.nip44Encrypt(bobPubkey, 'command payload')
    const plaintext = await bob.nip44Decrypt(alicePubkey, ciphertext)

    expect(plaintext).toBe('command payload')
  })

  it('fails to decrypt with the wrong peer key', async () => {
    const alice = createLocalKeySigner(generateSecretKey())
    const bob = createLocalKeySigner(generateSecretKey())
    const mallory = createLocalKeySigner(generateSecretKey())
    const bobPubkey = await bob.getPublicKey()
    const malloryPubkey = await mallory.getPublicKey()

    const ciphertext = await alice.nip44Encrypt(bobPubkey, 'secret')
    await expect(bob.nip44Decrypt(malloryPubkey, ciphertext)).rejects.toThrow()
  })
})

describe('nsec encode/decode', () => {
  it('round-trips a secret key through bech32', () => {
    const secretKey = generateSecretKey()
    const nsec = encodeNsec(secretKey)
    expect(nsec.startsWith('nsec1')).toBe(true)
    expect(decodeNsec(nsec)).toEqual(secretKey)
  })
})

describe('npubFromHex', () => {
  it('encodes a hex pubkey as bech32 npub', async () => {
    const signer = createLocalKeySigner(generateSecretKey())
    const pubkey = await signer.getPublicKey()
    expect(npubFromHex(pubkey).startsWith('npub1')).toBe(true)
  })
})
