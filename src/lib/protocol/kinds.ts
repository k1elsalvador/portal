/**
 * Nostr event kinds for the Command/Response channel.
 *
 * The wire contract (docs/kiosk-protocol/nostr-configuration-contract.md) originally proposed
 * 21201/21202, described as "regular -- not ephemeral, not replaceable, so relays retain them
 * across a kiosk reconnect". But per NIP-01's kind-range convention, 20000-29999 is the
 * *ephemeral* range -- relays are explicitly allowed to drop those events immediately instead of
 * storing them, which directly contradicts that stated intent (a kiosk briefly off its relay
 * could simply never see a command, with no error surfaced to either side).
 *
 * These constants use 3910/3911 instead -- inside NIP-01's regular (1000-9999) range and currently
 * unassigned in the NIPs registry -- pending confirmation with the kiosk-side team (flagged in
 * HANDOFF.md as an open question; cheap to change on that side). Keep any renumbering to this one
 * file.
 */
export const COMMAND_KIND = 3910
export const RESPONSE_KIND = 3911

/**
 * Remote enrollment ("Pairing Request"): a candidate administrator asks a kiosk to trust them,
 * sent while the operator has the kiosk's own Configuration screen open. Unlike Command/Response,
 * this is plaintext (no established conversation key means anything yet) and gets no Response --
 * approval is only observable by polling `nostr.status`'s `admins` array. See the "Remote
 * enrollment" section of nostr-configuration-contract.md.
 */
export const PAIRING_REQUEST_KIND = 3912
