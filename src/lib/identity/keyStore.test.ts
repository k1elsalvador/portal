import { generateSecretKey, getPublicKey } from 'nostr-tools'
import { beforeEach, describe, expect, it } from 'vitest'
import 'fake-indexeddb/auto'
import {
  deleteLocalIdentity,
  exportLocalIdentity,
  getStoredIdentityMeta,
  hasStoredIdentity,
  importIdentityBackup,
  saveLocalIdentity,
  unlockLocalIdentity,
} from './keyStore'
import { addKiosk, listKiosks } from '../kiosks/registry'
import { listKnownRelays, setRelayEnabled, upsertKnownRelays } from '../relays/registry'
import { getDb } from '../storage/db'

beforeEach(async () => {
  await deleteLocalIdentity()
  const db = await getDb()
  await db.clear('kiosks')
  await db.clear('relays')
})

describe('local identity storage', () => {
  it('reports no stored identity initially', async () => {
    expect(await hasStoredIdentity()).toBe(false)
  })

  it('saves, unlocks, and exposes metadata for a local identity', async () => {
    const secretKey = generateSecretKey()
    await saveLocalIdentity(secretKey, 'hunter2', 'My operator key')

    expect(await hasStoredIdentity()).toBe(true)

    const meta = await getStoredIdentityMeta()
    expect(meta?.pubkeyHex).toBe(getPublicKey(secretKey))
    expect(meta?.label).toBe('My operator key')

    const unlocked = await unlockLocalIdentity('hunter2')
    expect(unlocked).toEqual(secretKey)
  })

  it('rejects unlocking with the wrong passphrase', async () => {
    await saveLocalIdentity(generateSecretKey(), 'correct', 'label')
    await expect(unlockLocalIdentity('incorrect')).rejects.toThrow()
  })

  it('throws unlocking when nothing is stored', async () => {
    await expect(unlockLocalIdentity('anything')).rejects.toThrow(/No local identity/)
  })

  it('deletes the stored identity', async () => {
    await saveLocalIdentity(generateSecretKey(), 'pw', 'label')
    await deleteLocalIdentity()
    expect(await hasStoredIdentity()).toBe(false)
  })
})

describe('identity backup export/import', () => {
  it('round-trips an identity through an exported backup', async () => {
    const secretKey = generateSecretKey()
    await saveLocalIdentity(secretKey, 'hunter2', 'My operator key')

    const backup = await exportLocalIdentity('hunter2')
    expect(backup.format).toBe('k1-portal-identity-backup')
    expect(backup.pubkeyHex).toBe(getPublicKey(secretKey))
    expect(backup.label).toBe('My operator key')

    // Restore into a "fresh browser" (after wiping local state), as a file would round-trip it.
    await deleteLocalIdentity()
    const restored = await importIdentityBackup(JSON.parse(JSON.stringify(backup)), 'hunter2')
    expect(restored).toEqual(secretKey)

    const meta = await getStoredIdentityMeta()
    expect(meta?.pubkeyHex).toBe(getPublicKey(secretKey))
    expect(meta?.label).toBe('My operator key')
    expect(await unlockLocalIdentity('hunter2')).toEqual(secretKey)
  })

  it('refuses to export with the wrong passphrase', async () => {
    await saveLocalIdentity(generateSecretKey(), 'correct', 'label')
    await expect(exportLocalIdentity('incorrect')).rejects.toThrow()
  })

  it('refuses to export when nothing is stored', async () => {
    await expect(exportLocalIdentity('anything')).rejects.toThrow(/No local identity/)
  })

  it('rejects importing a backup with the wrong passphrase', async () => {
    await saveLocalIdentity(generateSecretKey(), 'right', 'label')
    const backup = await exportLocalIdentity('right')
    await expect(importIdentityBackup(backup, 'wrong')).rejects.toThrow(/Wrong passphrase/)
  })

  it('rejects files that are not identity backups', async () => {
    await expect(importIdentityBackup({ hello: 'world' }, 'pw')).rejects.toThrow(/not a K1 Portal identity backup/)
    await expect(importIdentityBackup(null, 'pw')).rejects.toThrow(/not a K1 Portal identity backup/)
    await expect(importIdentityBackup('nsec1abc', 'pw')).rejects.toThrow(/not a K1 Portal identity backup/)
  })

  it('includes known kiosks and relays in the export, and restores them on import', async () => {
    await saveLocalIdentity(generateSecretKey(), 'hunter2', 'My operator key')
    await addKiosk('a'.repeat(64), 'Lobby kiosk', ['wss://relay.example.com'])
    await upsertKnownRelays(['wss://relay.example.com', 'wss://other.example.com'])
    await setRelayEnabled('wss://other.example.com', false)

    const backup = await exportLocalIdentity('hunter2')
    expect(backup.kiosks).toHaveLength(1)
    expect(backup.kiosks[0].pubkeyHex).toBe('a'.repeat(64))
    expect(backup.relays.map((r) => r.url).sort()).toEqual(['wss://other.example.com', 'wss://relay.example.com'])
    expect(backup.relays.find((r) => r.url === 'wss://other.example.com')?.enabled).toBe(false)

    // Restore into a browser that already has its own, different kiosk on file -- the backup
    // should add/overwrite what it knows about without deleting that one.
    await deleteLocalIdentity()
    const db = await getDb()
    await db.clear('kiosks')
    await db.clear('relays')
    await addKiosk('b'.repeat(64), 'Someone else\'s kiosk', [])

    await importIdentityBackup(JSON.parse(JSON.stringify(backup)), 'hunter2')

    const kiosks = await listKiosks()
    expect(kiosks.map((k) => k.pubkeyHex).sort()).toEqual(['a'.repeat(64), 'b'.repeat(64)].sort())
    const relays = await listKnownRelays()
    expect(relays.find((r) => r.url === 'wss://other.example.com')?.enabled).toBe(false)
    expect(relays.find((r) => r.url === 'wss://relay.example.com')?.enabled).toBe(true)
  })

  it('restores an identity from a pre-kiosks/relays (version 1) backup without kiosks or relays', async () => {
    const secretKey = generateSecretKey()
    await saveLocalIdentity(secretKey, 'hunter2', 'My operator key')
    const backup = await exportLocalIdentity('hunter2')
    // Simulate an old export: no `kiosks`/`relays` keys at all, version 1.
    const legacyBackup = JSON.parse(JSON.stringify(backup))
    delete legacyBackup.kiosks
    delete legacyBackup.relays
    legacyBackup.version = 1

    await deleteLocalIdentity()
    const restored = await importIdentityBackup(legacyBackup, 'hunter2')
    expect(restored).toEqual(secretKey)
    expect(await listKiosks()).toEqual([])
  })
})
