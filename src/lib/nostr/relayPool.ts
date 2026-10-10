import { SimplePool } from 'nostr-tools'
import type { Event, EventTemplate } from 'nostr-tools'

/**
 * Thin wrapper around nostr-tools' SimplePool. One pool for the whole app -- SimplePool already
 * multiplexes connections per relay URL, so kiosks sharing a relay share the underlying socket.
 *
 * enablePing/enableReconnect are both off by default in nostr-tools, and that combination is a
 * trap: a browser WebSocket can go "zombie" (TCP silently dead -- laptop sleep, wifi handoff, NAT/
 * idle timeout, backgrounded-tab throttling) while `readyState` still reports OPEN, because
 * nothing ever told the browser otherwise. Without enablePing, nostr-tools' only liveness check
 * (a throwaway subscription used as an EOSE-based ping, since browsers don't expose real WS
 * ping/pong to JS) never runs, so a zombie connection is never detected. Without enableReconnect,
 * even a connection that *is* detected as dead just gets dropped, not rebuilt. Together: publishes
 * and subscriptions silently go nowhere -- no error, no timeout signal, nothing -- until some
 * unrelated event (OS finally notices the dead TCP connection) forces a real reconnect. This
 * reproduced in the field: kiosk received and answered a command (confirmed via the kiosk's own
 * logcat and a direct relay `strfry scan` for the response event id), but the portal never saw
 * it and timed out, repeatedly, until "waking up" on its own.
 */
let pool: SimplePool | undefined
let watchdogHandle: ReturnType<typeof setInterval> | undefined
let lastKnownStatus = new Map<string, boolean>()

const LOG_PREFIX = '[relayPool]'
// Poll interval for the disconnect watchdog below. nostr-tools' SimplePool only exposes
// onRelayConnectionSuccess/Failure (fired on (re)connect attempts) -- there is no public
// "onDisconnect" callback, so an actual drop (e.g. the 20s idle-close, or a hard failure that
// happens between reconnect attempts) is otherwise invisible to us until the *next* successful
// reconnect log appears, with no way to tell how long the gap was or why. Polling the public
// listConnectionStatus() API and logging transitions fills that gap.
const WATCHDOG_INTERVAL_MS = 2_000

function startWatchdog() {
  if (watchdogHandle !== undefined) return
  watchdogHandle = setInterval(() => {
    const current = getPool().listConnectionStatus()
    for (const [url, connected] of current) {
      const previous = lastKnownStatus.get(url)
      if (previous !== undefined && previous !== connected) {
        console.warn(`${LOG_PREFIX} relay connection status changed`, {
          url,
          connected,
          at: new Date().toISOString(),
        })
      }
    }
    lastKnownStatus = new Map(current)
  }, WATCHDOG_INTERVAL_MS)
}

export function getPool(): SimplePool {
  if (!pool) {
    pool = new SimplePool({ enablePing: true, enableReconnect: true })
    pool.onRelayConnectionSuccess = (url) => {
      console.info(`${LOG_PREFIX} relay connected`, { url, at: new Date().toISOString() })
    }
    pool.onRelayConnectionFailure = (url) => {
      console.warn(`${LOG_PREFIX} relay connection failed`, { url, at: new Date().toISOString() })
    }
    startWatchdog()
  }
  return pool
}

/**
 * Snapshot of which relays the pool currently believes are connected. Diagnostic only -- pair
 * with a sendCommand timeout log to tell "pool thought it was connected but wasn't" (the zombie
 * scenario above) apart from "pool correctly knew it wasn't connected."
 */
export function getRelayConnectionStatus(relays: string[]): Record<string, boolean | 'unknown'> {
  const status = getPool().listConnectionStatus()
  return Object.fromEntries(relays.map((url) => [url, status.get(url) ?? 'unknown']))
}

/**
 * Actively dials a relay (SimplePool connects lazily otherwise, so a relay nothing has
 * subscribed/published to yet would just show up as "unknown" forever). Used for the Settings
 * relay panel's live status column and its "test before adding" action.
 */
export async function testRelayConnection(url: string, timeoutMs = 6_000): Promise<boolean> {
  try {
    await getPool().ensureRelay(url, { connectionTimeout: timeoutMs })
    return true
  } catch {
    return false
  }
}

/**
 * Publishes a signed event to every relay in `relays`, per the contract's resilience guidance:
 * publish to every relay the operator has reason to expect a kiosk is listening on. Returns which
 * relays actually accepted it -- a relay rejecting or timing out is not fatal, since only one
 * needs to deliver the event to the kiosk.
 */
export async function publishToRelays(relays: string[], event: Event): Promise<{ relay: string; ok: boolean; reason?: string }[]> {
  const results = getPool().publish(relays, event)
  return Promise.all(
    relays.map(async (relay, i) => {
      try {
        await results[i]
        return { relay, ok: true }
      } catch (err) {
        return { relay, ok: false, reason: err instanceof Error ? err.message : String(err) }
      }
    }),
  )
}

export interface SubscriptionHandle {
  close(): void
}

/** Subscribes across every relay in `relays`, deduplicating events seen on multiple relays. */
export function subscribeAcrossRelays(
  relays: string[],
  filter: Parameters<SimplePool['subscribeMany']>[1],
  onEvent: (event: Event) => void,
): SubscriptionHandle {
  const seen = new Set<string>()
  const sub = getPool().subscribeMany(relays, filter, {
    onevent(event) {
      if (seen.has(event.id)) return
      seen.add(event.id)
      onEvent(event)
    },
  })
  return { close: () => sub.close() }
}

export type { Event, EventTemplate }
