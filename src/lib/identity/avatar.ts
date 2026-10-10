/**
 * The identity "circle" shown next to an npub: its last 2 characters, on a color picked from this
 * fixed palette. The kiosk app computes the same two things from the same public key, so the
 * circle on the kiosk's approval screen matches the one on the form that sent the request -- if
 * you change this list or the rule below, change the kiosk's copy too. Every entry keeps at least
 * a 4.5:1 contrast ratio against white letters.
 */
export const IDENTITY_AVATAR_PALETTE = [
  '#c4453a', // red
  '#b5541a', // orange
  '#1e7a44', // green
  '#0f7490', // cyan
  '#3d5ce0', // blue
  '#7b3fb5', // purple
  '#b23a6a', // rose
  '#4a5568', // slate
] as const

/** palette[firstByteOfPubkey % palette.length] */
export function identityAvatarColor(pubkeyHex: string): string {
  const firstByte = parseInt(pubkeyHex.slice(0, 2), 16)
  return IDENTITY_AVATAR_PALETTE[(Number.isNaN(firstByte) ? 0 : firstByte) % IDENTITY_AVATAR_PALETTE.length]
}

export function identityAvatarLetters(npub: string): string {
  return npub.slice(-2)
}
