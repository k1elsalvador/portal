import type { Event } from 'nostr-tools'
import type { Signer } from '../identity/types'
import { buildCommand, encodeCommand, parseResponse } from '../protocol/envelope'
import { COMMAND_KIND, RESPONSE_KIND } from '../protocol/kinds'
import type { MethodName, MethodParams, MethodResult } from '../protocol/methods'
import {
  getRelayConnectionStatus,
  publishToRelays as defaultPublish,
  subscribeAcrossRelays as defaultSubscribe,
} from '../nostr/relayPool'

export interface CommandContext {
  signer: Signer
  kioskPubkeyHex: string
  relays: string[]
}

export type CommandResult<R> =
  | { kind: 'ok'; result: R }
  | { kind: 'error'; error: string }
  /** No response (ack or final) arrived within `timeoutMs` -- indistinguishable, by contract
   *  design, from "kiosk offline" or "we are not a trusted admin". Not an error. */
  | { kind: 'timeout' }

export interface SendCommandOptions {
  /**
   * Milliseconds to wait for a *first* response (immediate result, or a deferred ack) before
   * giving up. Once a deferred ack arrives this no longer applies -- the kiosk may take
   * arbitrarily long to reach its Home Screen, and the contract defines no bound on that wait.
   */
  timeoutMs?: number
  /** Called once if the kiosk acks the command as deferred (queued, not yet applied). */
  onDeferred?: () => void
  publish?: typeof defaultPublish
  subscribe?: typeof defaultSubscribe
}

const DEFAULT_TIMEOUT_MS = 15_000

// Verbose by design: a request that silently times out is otherwise unforensicable after the
// fact (nothing to inspect once the Promise settles). Filter the browser console on this prefix.
// Deliberately logs envelope metadata only -- never decrypted `result`/`params` payloads, which
// can carry addresses/transaction detail.
const LOG_PREFIX = '[sendCommand]'

export async function sendCommand<M extends MethodName>(
  method: M,
  params: MethodParams<M>,
  ctx: CommandContext,
  options: SendCommandOptions = {},
): Promise<CommandResult<MethodResult<M>>> {
  const publish = options.publish ?? defaultPublish
  const subscribe = options.subscribe ?? defaultSubscribe
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS

  const envelope = buildCommand(method, params)
  const operatorPubkey = await ctx.signer.getPublicKey()
  const plaintext = encodeCommand(envelope)
  const content = await ctx.signer.nip44Encrypt(ctx.kioskPubkeyHex, plaintext)

  const signedEvent = await ctx.signer.signEvent({
    kind: COMMAND_KIND,
    tags: [['p', ctx.kioskPubkeyHex]],
    content,
    created_at: envelope.ts,
  })

  return new Promise<CommandResult<MethodResult<M>>>((resolve) => {
    let settled = false
    let timeoutHandle: ReturnType<typeof setTimeout> | undefined

    // `since` is a network-level optimization only (avoid the relay replaying old history) --
    // correctness comes entirely from matching the decrypted envelope's `id` below, not from this
    // filter. It must NOT be tight: `envelope.ts` is this browser's local clock, but the kiosk
    // stamps its own Response's `created_at` from ITS clock, and the two are two independent
    // devices with no guaranteed sync. Confirmed in the field: a portal machine running several
    // seconds fast produced a `since` later than the kiosk's (verified-accurate) response
    // timestamp, silently excluding every response, indistinguishable from a timeout. A wide
    // buffer absorbs realistic clock drift at negligible cost (the relay still only replays a few
    // minutes of history, not everything).
    const CLOCK_SKEW_BUFFER_SECONDS = 5 * 60
    const subscribeFilter = {
      kinds: [RESPONSE_KIND],
      authors: [ctx.kioskPubkeyHex],
      '#p': [operatorPubkey],
      since: envelope.ts - CLOCK_SKEW_BUFFER_SECONDS,
    }
    const handle = subscribe(ctx.relays, subscribeFilter, (event: Event) => {
      void handleEvent(event)
    })
    console.debug(`${LOG_PREFIX} subscribed`, {
      method,
      envelopeId: envelope.id,
      // ISO conversions of this browser's own clock, logged explicitly so a cross-device timing
      // discrepancy (this browser vs. the kiosk's independently-clocked logs) is visible directly
      // in the console next time, instead of requiring manual epoch arithmetic to even notice.
      at: new Date().toISOString(),
      envelopeTsAsIso: new Date(envelope.ts * 1000).toISOString(),
      filter: subscribeFilter,
      relays: ctx.relays,
    })

    async function handleEvent(event: Event) {
      if (settled) {
        console.debug(`${LOG_PREFIX} event arrived after already settled, ignoring`, {
          eventId: event.id,
          envelopeId: envelope.id,
          at: new Date().toISOString(),
        })
        return
      }

      let response
      try {
        const decrypted = await ctx.signer.nip44Decrypt(ctx.kioskPubkeyHex, event.content)
        response = parseResponse(decrypted)
      } catch (err) {
        console.debug(`${LOG_PREFIX} event did not decrypt/parse as a response -- ignoring`, {
          eventId: event.id,
          envelopeId: envelope.id,
          at: new Date().toISOString(),
          error: err instanceof Error ? err.message : String(err),
        })
        return // not decryptable as a response to us, or malformed -- ignore and keep waiting
      }
      if (response.id !== envelope.id) {
        console.debug(`${LOG_PREFIX} decrypted response belongs to a different request -- ignoring`, {
          eventId: event.id,
          expectedEnvelopeId: envelope.id,
          receivedEnvelopeId: response.id,
          at: new Date().toISOString(),
        })
        return
      }
      console.debug(`${LOG_PREFIX} matched response`, {
        eventId: event.id,
        envelopeId: envelope.id,
        ok: response.ok,
        deferred: response.deferred,
        at: new Date().toISOString(),
        // The kiosk's own clock, self-reported on this event -- compare against `at` above to spot
        // cross-device clock skew directly (see the CLOCK_SKEW_BUFFER_SECONDS comment above).
        eventCreatedAtAsIso: new Date(event.created_at * 1000).toISOString(),
      })

      if (response.deferred) {
        options.onDeferred?.()
        if (timeoutHandle !== undefined) clearTimeout(timeoutHandle)
        return // final response may arrive arbitrarily later; keep the subscription open
      }

      finish(
        response.ok
          ? { kind: 'ok', result: response.result as MethodResult<M> }
          : { kind: 'error', error: response.error ?? 'Unknown error' },
      )
    }

    function finish(result: CommandResult<MethodResult<M>>) {
      if (settled) return
      settled = true
      if (timeoutHandle !== undefined) clearTimeout(timeoutHandle)
      handle.close()
      resolve(result)
    }

    timeoutHandle = setTimeout(() => {
      // Relay connection status *as the pool believes it* at the moment of giving up -- if this
      // reports `true` for every relay yet we still timed out, that's the "zombie connection"
      // failure mode (readyState looks fine, but nothing has actually been flowing) rather than a
      // genuine "kiosk didn't answer" case. Compare against the kiosk's own logs / a direct relay
      // query for the expected response event id to tell the two apart.
      console.debug(`${LOG_PREFIX} timed out waiting for a response`, {
        method,
        envelopeId: envelope.id,
        timeoutMs,
        at: new Date().toISOString(),
        relayConnectionStatus: getRelayConnectionStatus(ctx.relays),
      })
      finish({ kind: 'timeout' })
    }, timeoutMs)

    publish(ctx.relays, signedEvent)
      .then((results) => {
        console.debug(`${LOG_PREFIX} command published`, {
          method,
          envelopeId: envelope.id,
          commandEventId: signedEvent.id,
          at: new Date().toISOString(),
          results,
        })
      })
      .catch(() => {
        // Individual relay failures are reported per-relay in the resolved array, not thrown; a
        // rejection here would only come from a caller-supplied `publish` misbehaving.
      })
  })
}
