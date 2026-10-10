import { generateSecretKey } from 'nostr-tools'
import { describe, expect, it } from 'vitest'
import { createLocalKeySigner } from '../identity/localKeySigner'
import { sendCommand } from './sendCommand'
import { createFakeRelayNetwork, createStubKiosk } from './testHarness'

async function setup(handle: Parameters<typeof createStubKiosk>[0]['handle']) {
  const network = createFakeRelayNetwork()
  const operatorSigner = createLocalKeySigner(generateSecretKey())
  const kioskSigner = createLocalKeySigner(generateSecretKey())
  const operatorPubkey = await operatorSigner.getPublicKey()
  const kioskPubkey = await kioskSigner.getPublicKey()

  const stubKiosk = createStubKiosk({
    network,
    signer: kioskSigner,
    trustedAdminPubkeyHex: operatorPubkey,
    handle,
  })

  const ctx = {
    signer: operatorSigner,
    kioskPubkeyHex: kioskPubkey,
    relays: ['wss://fake.relay'],
  }

  return { network, ctx, stubKiosk }
}

describe('sendCommand', () => {
  it('resolves ok with the kiosk result for a non-gated method', async () => {
    const { ctx, network } = await setup(() => ({ ok: true, result: { percent: 80 } }))

    const result = await sendCommand('volume.get', undefined, ctx, {
      publish: network.publish,
      subscribe: network.subscribe,
    })

    expect(result).toEqual({ kind: 'ok', result: { percent: 80 } })
  })

  it('resolves with the kiosk-reported error', async () => {
    const { ctx, network } = await setup(() => ({ ok: false, error: 'Unknown method' }))

    const result = await sendCommand('volume.get', undefined, ctx, {
      publish: network.publish,
      subscribe: network.subscribe,
    })

    expect(result).toEqual({ kind: 'error', error: 'Unknown method' })
  })

  it('times out when nothing responds (untrusted pubkey or offline kiosk)', async () => {
    const network = createFakeRelayNetwork()
    const operatorSigner = createLocalKeySigner(generateSecretKey())
    const ctx = {
      signer: operatorSigner,
      kioskPubkeyHex: (await createLocalKeySigner(generateSecretKey()).getPublicKey()),
      relays: ['wss://fake.relay'],
    }

    const result = await sendCommand('nostr.status', undefined, ctx, {
      publish: network.publish,
      subscribe: network.subscribe,
      timeoutMs: 20,
    })

    expect(result).toEqual({ kind: 'timeout' })
  })

  it('reports the deferred ack, then resolves once the final response arrives', async () => {
    const { ctx, network, stubKiosk } = await setup(() => 'defer')

    let deferredFired = false
    const pending = sendCommand(
      'config.save',
      undefined as never,
      ctx,
      {
        publish: network.publish,
        subscribe: network.subscribe,
        timeoutMs: 20,
        onDeferred: () => {
          deferredFired = true
        },
      },
    )

    // Give the fake relay's microtask chain time to deliver the deferred ack before the short
    // timeout would otherwise fire.
    await new Promise((r) => setTimeout(r, 5))
    expect(deferredFired).toBe(true)

    await stubKiosk.sendNextFinal()
    const result = await pending

    expect(result.kind).toBe('ok')
  })
})
