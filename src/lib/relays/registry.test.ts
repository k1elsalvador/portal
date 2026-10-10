import { beforeEach, describe, expect, it } from 'vitest'
import 'fake-indexeddb/auto'
import { addKiosk, removeKiosk, updateKioskRelays } from '../kiosks/registry'
import { getDb } from '../storage/db'
import {
  DEFAULT_RELAY_URL,
  filterEnabledRelays,
  listKnownRelays,
  setRelayEnabled,
  upsertKnownRelays,
} from './registry'

const PUBKEY_A = 'a'.repeat(64)

beforeEach(async () => {
  await removeKiosk(PUBKEY_A)
  const db = await getDb()
  await db.clear('relays')
  await db.clear('kiosks')
})

describe('known relays table', () => {
  it('always includes the default relay, even with nothing else known', async () => {
    const relays = await listKnownRelays()
    expect(relays.map((r) => r.url)).toEqual([DEFAULT_RELAY_URL])
    expect(relays[0].enabled).toBe(true)
  })

  it('registers new URLs as enabled by default, alongside the default relay', async () => {
    await upsertKnownRelays(['wss://a', 'wss://b'])
    const relays = await listKnownRelays()
    expect(relays.map((r) => r.url)).toEqual(['wss://a', 'wss://b', DEFAULT_RELAY_URL])
    expect(relays.every((r) => r.enabled)).toBe(true)
  })

  it('leaves an already-known relay untouched, even if re-upserted', async () => {
    await upsertKnownRelays(['wss://a'])
    await setRelayEnabled('wss://a', false)
    await upsertKnownRelays(['wss://a', 'wss://b']) // re-saving a kiosk that still lists wss://a
    const relays = await listKnownRelays()
    expect(relays.find((r) => r.url === 'wss://a')?.enabled).toBe(false)
    expect(relays.find((r) => r.url === 'wss://b')?.enabled).toBe(true)
  })

  it('leaves a disabled default relay disabled -- self-healing must not re-enable it', async () => {
    await listKnownRelays() // seed it
    await setRelayEnabled(DEFAULT_RELAY_URL, false)
    const relays = await listKnownRelays()
    expect(relays.find((r) => r.url === DEFAULT_RELAY_URL)?.enabled).toBe(false)
  })

  it('toggles enabled state, creating the entry if it did not exist yet', async () => {
    await setRelayEnabled('wss://fresh', false)
    expect((await listKnownRelays()).find((r) => r.url === 'wss://fresh')?.enabled).toBe(false)
  })
})

describe('filterEnabledRelays', () => {
  it('keeps a URL the table has no opinion on', () => {
    expect(filterEnabledRelays(['wss://unknown'], [])).toEqual(['wss://unknown'])
  })

  it('drops only explicitly disabled URLs', () => {
    const known = [
      { url: 'wss://a', enabled: true, addedAt: 0 },
      { url: 'wss://b', enabled: false, addedAt: 0 },
    ]
    expect(filterEnabledRelays(['wss://a', 'wss://b', 'wss://c'], known)).toEqual(['wss://a', 'wss://c'])
  })
})

describe('self-healing from the kiosk registry', () => {
  it('surfaces a newly-added kiosk\'s relays', async () => {
    await addKiosk(PUBKEY_A, 'Test kiosk', ['wss://one', 'wss://two'])
    const relays = await listKnownRelays()
    expect(relays.map((r) => r.url).sort()).toEqual([DEFAULT_RELAY_URL, 'wss://one', 'wss://two'].sort())
  })

  it('backfills relays for a kiosk that already existed before this table did', async () => {
    // Simulates a kiosk added by an older version of the app, before the relays table (and any
    // upsert-on-write) existed -- written directly to the kiosks store, bypassing addKiosk entirely.
    const db = await getDb()
    await db.put('kiosks', { pubkeyHex: PUBKEY_A, label: 'Pre-existing kiosk', relays: ['wss://legacy'], addedAt: 0 })
    const relays = await listKnownRelays()
    expect(relays.map((r) => r.url)).toContain('wss://legacy')
  })

  it('does not silently re-enable a relay an operator disabled when a kiosk relay list is re-saved', async () => {
    await addKiosk(PUBKEY_A, 'Test kiosk', ['wss://one'])
    await setRelayEnabled('wss://one', false)
    await updateKioskRelays(PUBKEY_A, ['wss://one', 'wss://two'])
    const relays = await listKnownRelays()
    expect(relays.find((r) => r.url === 'wss://one')?.enabled).toBe(false)
    expect(relays.find((r) => r.url === 'wss://two')?.enabled).toBe(true)
  })
})
