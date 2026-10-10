// In-memory fake relay for unit tests: enough filter matching (kinds/authors/#p) to exercise
// sendCommand's correlation logic without a real WebSocket or relay.
import type { Event, EventTemplate } from 'nostr-tools'
import type { Filter } from 'nostr-tools'
import type { SubscriptionHandle } from '../nostr/relayPool'

export function createFakeRelayNetwork() {
  const listeners: Array<{ filter: Filter; onEvent: (event: Event) => void }> = []

  function matches(filter: Filter, event: Event): boolean {
    if (filter.kinds && !filter.kinds.includes(event.kind)) return false
    if (filter.authors && !filter.authors.includes(event.pubkey)) return false
    const pTag = filter['#p']
    if (pTag && !event.tags.some((tag) => tag[0] === 'p' && pTag.includes(tag[1]))) return false
    return true
  }

  const publish: (relays: string[], event: Event) => Promise<{ relay: string; ok: boolean }[]> = async (
    relays,
    event,
  ) => {
    for (const entry of listeners) {
      if (matches(entry.filter, event)) entry.onEvent(event)
    }
    return relays.map((relay) => ({ relay, ok: true }))
  }

  const subscribe = (_relays: string[], filter: Filter, onEvent: (event: Event) => void): SubscriptionHandle => {
    const entry = { filter, onEvent }
    listeners.push(entry)
    return {
      close() {
        const i = listeners.indexOf(entry)
        if (i >= 0) listeners.splice(i, 1)
      },
    }
  }

  return { publish, subscribe }
}

export type FakeRelayNetwork = ReturnType<typeof createFakeRelayNetwork>

export interface StubKioskOptions {
  network: FakeRelayNetwork
  signer: import('../identity/types').Signer
  trustedAdminPubkeyHex: string
  handle: (method: string, params: unknown) => { ok: true; result?: unknown } | { ok: false; error: string } | 'defer'
}

/**
 * A minimal stand-in for a kiosk's NostrTransportService: decrypts Commands from the trusted
 * admin, calls `handle`, and publishes a Response. Returning 'defer' from `handle` sends the
 * deferred ack immediately and lets the test trigger the final response separately via
 * `sendFinal`.
 */
export function createStubKiosk(options: StubKioskOptions) {
  const { network, signer, trustedAdminPubkeyHex, handle } = options
  const pendingFinals: Array<() => Promise<void>> = []

  network.subscribe([], { kinds: [3910] }, (event) => {
    void (async () => {
      if (event.pubkey !== trustedAdminPubkeyHex) return
      const decrypted = await signer.nip44Decrypt(trustedAdminPubkeyHex, event.content)
      const command = JSON.parse(decrypted) as { id: string; method: string; params?: unknown }
      const outcome = handle(command.method, command.params)

      const kioskPubkey = await signer.getPublicKey()

      async function sendResponse(body: Record<string, unknown>) {
        const content = await signer.nip44Encrypt(trustedAdminPubkeyHex, JSON.stringify({ v: 1, id: command.id, ...body }))
        const template: EventTemplate = {
          kind: 3911,
          tags: [['p', trustedAdminPubkeyHex]],
          content,
          created_at: Math.floor(Date.now() / 1000),
        }
        const signed = await signer.signEvent(template)
        void kioskPubkey
        await network.publish([], signed)
      }

      if (outcome === 'defer') {
        await sendResponse({ ok: true, deferred: true })
        pendingFinals.push(() => sendResponse({ ok: true, result: undefined }))
      } else {
        await sendResponse(outcome)
      }
    })()
  })

  return {
    async sendNextFinal() {
      const next = pendingFinals.shift()
      if (!next) throw new Error('No pending deferred command to finalize')
      await next()
    },
  }
}
