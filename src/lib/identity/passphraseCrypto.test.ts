import { describe, expect, it } from 'vitest'
import { decryptWithPassphrase, encryptWithPassphrase } from './passphraseCrypto'

describe('passphrase encryption round trip', () => {
  it('decrypts what it encrypted with the right passphrase', async () => {
    const secret = crypto.getRandomValues(new Uint8Array(32))
    const blob = await encryptWithPassphrase(secret, 'correct horse battery staple')
    const decrypted = await decryptWithPassphrase(blob, 'correct horse battery staple')
    expect(decrypted).toEqual(secret)
  })

  it('rejects the wrong passphrase', async () => {
    const secret = crypto.getRandomValues(new Uint8Array(32))
    const blob = await encryptWithPassphrase(secret, 'right passphrase')
    await expect(decryptWithPassphrase(blob, 'wrong passphrase')).rejects.toThrow()
  })

  it('produces a different salt/iv/ciphertext each time', async () => {
    const secret = crypto.getRandomValues(new Uint8Array(32))
    const a = await encryptWithPassphrase(secret, 'same passphrase')
    const b = await encryptWithPassphrase(secret, 'same passphrase')
    expect(a.salt).not.toBe(b.salt)
    expect(a.iv).not.toBe(b.iv)
    expect(a.ciphertext).not.toBe(b.ciphertext)
  })
})
