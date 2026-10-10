import { getDb } from '../storage/db'
import type { KioskRecord } from '../storage/db'
import type { NostrStatusDto } from '../protocol/dtos'

export type { KioskRecord }

export async function listKiosks(): Promise<KioskRecord[]> {
  const db = await getDb()
  const all = await db.getAll('kiosks')
  return all.sort((a, b) => a.addedAt - b.addedAt)
}

export async function getKiosk(pubkeyHex: string): Promise<KioskRecord | undefined> {
  const db = await getDb()
  return db.get('kiosks', pubkeyHex)
}

export async function addKiosk(pubkeyHex: string, label: string, relays: string[]): Promise<KioskRecord> {
  const db = await getDb()
  const existing = await db.get('kiosks', pubkeyHex)
  if (existing) {
    throw new Error('A kiosk with this pubkey is already in the registry')
  }
  const record: KioskRecord = { pubkeyHex, label, relays, addedAt: Date.now() }
  await db.put('kiosks', record)
  return record
}

export async function removeKiosk(pubkeyHex: string): Promise<void> {
  const db = await getDb()
  await db.delete('kiosks', pubkeyHex)
}

/**
 * Upserts full kiosk records from a restored identity backup -- overwrites any local kiosk with
 * the same pubkeyHex (the backup wins), leaves kiosks not present in the backup untouched. Unlike
 * `addKiosk`, this never throws on a duplicate: restoring is expected to overlap with what's
 * already in this browser.
 */
export async function restoreKiosks(records: KioskRecord[]): Promise<void> {
  if (records.length === 0) return
  const db = await getDb()
  const tx = db.transaction('kiosks', 'readwrite')
  await Promise.all([...records.map((record) => tx.store.put(record)), tx.done])
}

export async function updateKioskRelays(pubkeyHex: string, relays: string[]): Promise<void> {
  const db = await getDb()
  const record = await db.get('kiosks', pubkeyHex)
  if (!record) throw new Error('Kiosk not found')
  await db.put('kiosks', { ...record, relays })
}

export async function updateKioskLabel(pubkeyHex: string, label: string): Promise<void> {
  const db = await getDb()
  const record = await db.get('kiosks', pubkeyHex)
  if (!record) throw new Error('Kiosk not found')
  await db.put('kiosks', { ...record, label })
}

/** Caches the result of a `nostr.status` call, per the contract's capability-discovery guidance. */
export async function cacheKioskStatus(pubkeyHex: string, status: NostrStatusDto): Promise<void> {
  const db = await getDb()
  const record = await db.get('kiosks', pubkeyHex)
  if (!record) throw new Error('Kiosk not found')
  await db.put('kiosks', { ...record, cachedStatus: status, cachedStatusAt: Date.now() })
}

export function supportsMethod(record: KioskRecord, method: string): boolean {
  const status = record.cachedStatus as NostrStatusDto | undefined
  if (!status) return true // unknown -- don't hide UI before we've ever checked
  return status.supportedMethods.includes(method)
}
