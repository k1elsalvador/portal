/**
 * Relays carry every signed command for a kiosk, so only encrypted transport is accepted: plain
 * `ws://` would expose them (and who is talking to whom) on the network path, and browsers block
 * it from an https page anyway.
 */
export function isSecureRelayUrl(value: string): boolean {
  try {
    const url = new URL(value.trim())
    return url.protocol === 'wss:' && url.hostname !== ''
  } catch {
    return false
  }
}
