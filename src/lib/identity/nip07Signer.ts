import type { Event, EventTemplate } from 'nostr-tools'
import type { Signer } from './types'

interface Nip07Provider {
  getPublicKey(): Promise<string>
  signEvent(event: EventTemplate): Promise<Event>
  nip44?: {
    encrypt(peerPubkeyHex: string, plaintext: string): Promise<string>
    decrypt(peerPubkeyHex: string, ciphertext: string): Promise<string>
  }
}

function getProvider(): Nip07Provider | undefined {
  return (globalThis as { nostr?: Nip07Provider }).nostr
}

export function isNip07Available(): boolean {
  return getProvider() !== undefined
}

/**
 * Wraps a NIP-07 browser extension (Alby, nos2x, etc.) as a Signer. The extension holds the key;
 * this adapter never sees raw key material. NIP-44 support is required by the wire contract --
 * an extension exposing only the older nip04 is not sufficient and is rejected explicitly rather
 * than silently falling back to a weaker encryption scheme.
 */
export function createNip07Signer(): Signer {
  const provider = getProvider()
  if (!provider) {
    throw new Error('No NIP-07 provider found (window.nostr is unavailable)')
  }

  function requireNip44() {
    if (!provider!.nip44) {
      throw new Error('This NIP-07 extension does not support NIP-44 encryption, which this app requires')
    }
    return provider!.nip44
  }

  return {
    getPublicKey: () => provider.getPublicKey(),
    signEvent: (event) => provider.signEvent(event),
    nip44Encrypt: async (peerPubkeyHex, plaintext) => requireNip44().encrypt(peerPubkeyHex, plaintext),
    nip44Decrypt: async (peerPubkeyHex, ciphertext) => requireNip44().decrypt(peerPubkeyHex, ciphertext),
  }
}
