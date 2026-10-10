import { finalizeEvent, getPublicKey, nip19 } from 'nostr-tools'
import { decrypt as nip44Decrypt, encrypt as nip44Encrypt, getConversationKey } from 'nostr-tools/nip44'
import type { Signer } from './types'

/**
 * A signer backed by a secret key held only in memory (never persisted by this object -- see
 * keyStore.ts for the encrypted-at-rest side). Conversation keys are derived fresh per call rather
 * than cached, since NIP-44 conversation keys are cheap to derive and caching would mean holding
 * more key material in memory than necessary.
 */
export function createLocalKeySigner(secretKey: Uint8Array): Signer {
  const pubkeyHex = getPublicKey(secretKey)

  return {
    async getPublicKey() {
      return pubkeyHex
    },
    async signEvent(event) {
      return finalizeEvent(event, secretKey)
    },
    async nip44Encrypt(peerPubkeyHex, plaintext) {
      const conversationKey = getConversationKey(secretKey, peerPubkeyHex)
      return nip44Encrypt(plaintext, conversationKey)
    },
    async nip44Decrypt(peerPubkeyHex, ciphertext) {
      const conversationKey = getConversationKey(secretKey, peerPubkeyHex)
      return nip44Decrypt(ciphertext, conversationKey)
    },
  }
}

export function npubFromHex(pubkeyHex: string): string {
  return nip19.npubEncode(pubkeyHex)
}

export function decodeNsec(nsec: string): Uint8Array {
  const decoded = nip19.decode(nsec)
  if (decoded.type !== 'nsec') {
    throw new Error('Not an nsec-encoded private key')
  }
  return decoded.data
}

export function encodeNsec(secretKey: Uint8Array): string {
  return nip19.nsecEncode(secretKey)
}
