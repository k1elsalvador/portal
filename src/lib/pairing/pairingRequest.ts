import type { Event } from 'nostr-tools'
import type { Signer } from '../identity/types'
import { PAIRING_REQUEST_KIND } from '../protocol/kinds'

/**
 * Relay-storage hygiene only (NIP-40) -- the kiosk itself enforces no expiry and keeps no queue;
 * it simply never receives a request published outside the window its Configuration screen was
 * open for. This just keeps relays from holding onto a stale, never-to-be-read event forever.
 */
const EXPIRATION_SECONDS = 60 * 60

export interface PairingRequestContent {
  /** Free text shown to the operator on the kiosk's own approval screen. */
  label?: string
}

/**
 * Builds and signs a Pairing Request (kind 3912) event. Deliberately plaintext -- there's no
 * established trust relationship yet for a NIP-44 conversation key to mean anything, and nothing
 * in the payload is sensitive.
 */
export async function buildPairingRequestEvent(
  signer: Signer,
  kioskPubkeyHex: string,
  label?: string,
): Promise<Event> {
  const content: PairingRequestContent = label ? { label } : {}
  const now = Math.floor(Date.now() / 1000)
  return signer.signEvent({
    kind: PAIRING_REQUEST_KIND,
    tags: [
      ['p', kioskPubkeyHex],
      ['expiration', String(now + EXPIRATION_SECONDS)],
    ],
    content: JSON.stringify(content),
    created_at: now,
  })
}
