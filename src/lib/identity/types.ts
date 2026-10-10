import type { Event, EventTemplate } from 'nostr-tools'

/**
 * Unifies the two ways this client can sign events and perform NIP-44 crypto: a NIP-07 browser
 * extension (key never enters the page) or a locally held key (generated/imported, encrypted at
 * rest -- see passphraseCrypto.ts). Every caller in lib/commands/lib/nostr talks to this
 * interface only, never to a concrete key.
 */
export interface Signer {
  getPublicKey(): Promise<string>
  signEvent(event: EventTemplate): Promise<Event>
  nip44Encrypt(peerPubkeyHex: string, plaintext: string): Promise<string>
  nip44Decrypt(peerPubkeyHex: string, ciphertext: string): Promise<string>
}
