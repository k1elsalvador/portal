import { beforeEach, describe, expect, it } from 'vitest'
import 'fake-indexeddb/auto'
import type { NostrStatusDto } from '../protocol/dtos'
import { addKiosk, cacheKioskStatus, getKiosk, listKiosks, removeKiosk, supportsMethod, updateKioskLabel, updateKioskRelays } from './registry'

const PUBKEY_A = 'a'.repeat(64)
const PUBKEY_B = 'b'.repeat(64)

beforeEach(async () => {
  for (const pubkey of [PUBKEY_A, PUBKEY_B]) {
    await removeKiosk(pubkey)
  }
})

describe('kiosk registry', () => {
  it('adds and retrieves a kiosk', async () => {
    await addKiosk(PUBKEY_A, 'Downtown Kiosk', ['wss://relay.one'])
    const kiosk = await getKiosk(PUBKEY_A)
    expect(kiosk?.label).toBe('Downtown Kiosk')
    expect(kiosk?.relays).toEqual(['wss://relay.one'])
  })

  it('refuses to add a duplicate pubkey', async () => {
    await addKiosk(PUBKEY_A, 'First', [])
    await expect(addKiosk(PUBKEY_A, 'Second', [])).rejects.toThrow(/already/)
  })

  it('lists kiosks in the order they were added', async () => {
    await addKiosk(PUBKEY_A, 'First', [])
    await addKiosk(PUBKEY_B, 'Second', [])
    const kiosks = await listKiosks()
    expect(kiosks.map((k) => k.label)).toEqual(['First', 'Second'])
  })

  it('updates relays and label', async () => {
    await addKiosk(PUBKEY_A, 'Original', ['wss://a'])
    await updateKioskRelays(PUBKEY_A, ['wss://a', 'wss://b'])
    await updateKioskLabel(PUBKEY_A, 'Renamed')
    const kiosk = await getKiosk(PUBKEY_A)
    expect(kiosk?.relays).toEqual(['wss://a', 'wss://b'])
    expect(kiosk?.label).toBe('Renamed')
  })

  it('removes a kiosk', async () => {
    await addKiosk(PUBKEY_A, 'Gone soon', [])
    await removeKiosk(PUBKEY_A)
    expect(await getKiosk(PUBKEY_A)).toBeUndefined()
  })
})

describe('capability caching', () => {
  const status: NostrStatusDto = {
    publicKeyHex: PUBKEY_A,
    npub: 'npub1fake',
    enabled: true,
    relays: [],
    connected: true,
    portalUrl: 'https://portal.example',
    admins: [],
    pendingAdminRequest: null,
    appVersionName: '1.0.0',
    appVersionCode: 1,
    supportedMethods: ['config.get', 'volume.get'],
  }

  it('assumes a method is supported before nostr.status has ever been cached', async () => {
    await addKiosk(PUBKEY_A, 'Unknown caps', [])
    const kiosk = await getKiosk(PUBKEY_A)
    expect(supportsMethod(kiosk!, 'media.addFromUrl')).toBe(true)
  })

  it('gates on supportedMethods once cached', async () => {
    await addKiosk(PUBKEY_A, 'Known caps', [])
    await cacheKioskStatus(PUBKEY_A, status)
    const kiosk = await getKiosk(PUBKEY_A)
    expect(supportsMethod(kiosk!, 'volume.get')).toBe(true)
    expect(supportsMethod(kiosk!, 'media.addFromUrl')).toBe(false)
  })
})
