import { afterEach, describe, expect, it, vi } from 'vitest'
import { createNip07Signer, isNip07Available } from './nip07Signer'

afterEach(() => {
  delete (globalThis as { nostr?: unknown }).nostr
})

describe('isNip07Available', () => {
  it('is false when window.nostr is absent', () => {
    expect(isNip07Available()).toBe(false)
  })

  it('is true when window.nostr is present', () => {
    ;(globalThis as { nostr?: unknown }).nostr = {}
    expect(isNip07Available()).toBe(true)
  })
})

describe('createNip07Signer', () => {
  it('throws when no provider is present', () => {
    expect(() => createNip07Signer()).toThrow(/No NIP-07 provider/)
  })

  it('delegates getPublicKey/signEvent to the provider', async () => {
    const signEvent = vi.fn().mockResolvedValue({ id: 'abc', sig: 'def' })
    ;(globalThis as { nostr?: unknown }).nostr = {
      getPublicKey: vi.fn().mockResolvedValue('pubkey-hex'),
      signEvent,
    }
    const signer = createNip07Signer()
    expect(await signer.getPublicKey()).toBe('pubkey-hex')
    const template = { kind: 1, tags: [], content: 'hi', created_at: 0 }
    await signer.signEvent(template)
    expect(signEvent).toHaveBeenCalledWith(template)
  })

  it('rejects nip44 calls when the extension does not support it', async () => {
    ;(globalThis as { nostr?: unknown }).nostr = {
      getPublicKey: vi.fn(),
      signEvent: vi.fn(),
    }
    const signer = createNip07Signer()
    await expect(signer.nip44Encrypt('peer', 'text')).rejects.toThrow(/does not support NIP-44/)
  })

  it('delegates nip44 encrypt/decrypt when supported', async () => {
    const encrypt = vi.fn().mockResolvedValue('ciphertext')
    const decrypt = vi.fn().mockResolvedValue('plaintext')
    ;(globalThis as { nostr?: unknown }).nostr = {
      getPublicKey: vi.fn(),
      signEvent: vi.fn(),
      nip44: { encrypt, decrypt },
    }
    const signer = createNip07Signer()
    expect(await signer.nip44Encrypt('peer', 'plaintext')).toBe('ciphertext')
    expect(encrypt).toHaveBeenCalledWith('peer', 'plaintext')
    expect(await signer.nip44Decrypt('peer', 'ciphertext')).toBe('plaintext')
  })
})
