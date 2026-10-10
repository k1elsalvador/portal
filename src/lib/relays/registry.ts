import { getDb } from '../storage/db'
import type { RelayRecord } from '../storage/db'

export type { RelayRecord }

/**
 * The kiosk software's own default relay. Always present in the known-relays list -- an operator
 * can disable it, but there's no way to delete a relay from this table at all, so "always listed"
 * falls out of this being re-seeded (idempotently) on every read.
 */
export const DEFAULT_RELAY_URL = 'wss://relay.k1.sv'

/**
 * Returns every relay the portal knows about, self-healing the table first: re-seeds the default
 * relay plus every relay any registered kiosk currently lists (covers both a fresh DB and an
 * existing one from before this table existed -- those kiosks' relays were never backfilled
 * otherwise). Reads the kiosks store directly rather than importing from `lib/kiosks` to avoid a
 * cross-module cycle (kiosks/registry.ts calls into this module too).
 */
export async function listKnownRelays(): Promise<RelayRecord[]> {
  const db = await getDb()
  const kiosks = await db.getAll('kiosks')
  const kioskRelays = kiosks.flatMap((k) => k.relays)
  await upsertKnownRelays([DEFAULT_RELAY_URL, ...kioskRelays])
  const all = await db.getAll('relays')
  return all.sort((a, b) => a.url.localeCompare(b.url))
}

/**
 * Registers any URLs the portal hasn't seen before, defaulting each to enabled (matches the
 * behavior before this table existed, where every relay a kiosk listed was simply used). Already-
 * known URLs are left untouched -- this must never silently flip a relay an operator disabled
 * back on just because some kiosk's relay list happened to be re-saved.
 */
export async function upsertKnownRelays(urls: string[]): Promise<void> {
  if (urls.length === 0) return
  const db = await getDb()
  const existing = new Set(await db.getAllKeys('relays'))
  const missing = urls.filter((url) => !existing.has(url))
  if (missing.length === 0) return
  const tx = db.transaction('relays', 'readwrite')
  await Promise.all([
    ...missing.map((url) => tx.store.put({ url, enabled: true, addedAt: Date.now() })),
    tx.done,
  ])
}

/**
 * Upserts full relay records (including their enabled state) from a restored identity backup --
 * overwrites any local relay with the same URL (the backup wins), leaves relays not present in
 * the backup untouched. Unlike `upsertKnownRelays` (URL-only, always defaults to enabled), this
 * preserves whatever enabled/disabled state the backup recorded.
 */
export async function restoreRelays(records: RelayRecord[]): Promise<void> {
  if (records.length === 0) return
  const db = await getDb()
  const tx = db.transaction('relays', 'readwrite')
  await Promise.all([...records.map((record) => tx.store.put(record)), tx.done])
}

export async function setRelayEnabled(url: string, enabled: boolean): Promise<void> {
  const db = await getDb()
  const existing = await db.get('relays', url)
  const record: RelayRecord = existing ? { ...existing, enabled } : { url, enabled, addedAt: Date.now() }
  await db.put('relays', record)
}

/**
 * The relays a command for one kiosk is sent over: that kiosk's own recorded relays, minus any
 * the operator switched off. Deliberately not a portal-wide pool -- a relay one kiosk reports must
 * never start carrying other kiosks' traffic; to use a relay for another kiosk, add it to that
 * kiosk's own list.
 */
export function filterEnabledRelays(urls: string[], knownRelays: RelayRecord[]): string[] {
  const disabled = new Set(knownRelays.filter((r) => !r.enabled).map((r) => r.url))
  return urls.filter((url) => !disabled.has(url))
}
