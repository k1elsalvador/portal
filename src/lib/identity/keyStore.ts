import { getDb } from '../storage/db'
import type { KioskRecord, RelayRecord, StoredIdentity } from '../storage/db'
import { restoreKiosks } from '../kiosks/registry'
import { restoreRelays } from '../relays/registry'
import { decryptWithPassphrase, encryptWithPassphrase, type EncryptedBlob } from './passphraseCrypto'
import { getPublicKey } from 'nostr-tools'

const RECORD_ID = 'default'

/**
 * Portable backup of a locally stored identity, plus the portal's known-kiosks and known-relays
 * registries -- everything needed to fully reconstitute this browser's local state elsewhere, not
 * just the key. The secret key inside `blob` stays encrypted with the operator's passphrase — the
 * file alone is useless without it; `kiosks`/`relays` are plain (nothing sensitive lives there).
 *
 * `version: 1` backups (from before kiosks/relays were included) still parse -- see `parseBackup`
 * -- they just restore an identity with no kiosks/relays attached.
 */
export interface IdentityBackup {
  format: 'k1-portal-identity-backup'
  version: 2
  pubkeyHex: string
  label: string
  createdAt: number
  blob: EncryptedBlob
  kiosks: KioskRecord[]
  relays: RelayRecord[]
}

export async function hasStoredIdentity(): Promise<boolean> {
  const db = await getDb()
  return (await db.get('identity', RECORD_ID)) !== undefined
}

export async function getStoredIdentityMeta(): Promise<Pick<StoredIdentity, 'pubkeyHex' | 'label' | 'createdAt'> | undefined> {
  const db = await getDb()
  const record = await db.get('identity', RECORD_ID)
  if (!record) return undefined
  const { pubkeyHex, label, createdAt } = record
  return { pubkeyHex, label, createdAt }
}

export async function saveLocalIdentity(secretKey: Uint8Array, passphrase: string, label: string): Promise<void> {
  const blob = await encryptWithPassphrase(secretKey, passphrase)
  const record: StoredIdentity = {
    id: RECORD_ID,
    pubkeyHex: getPublicKey(secretKey),
    blob,
    label,
    createdAt: Date.now(),
  }
  const db = await getDb()
  await db.put('identity', record)
}

/** Throws if there's no stored identity, or if the passphrase is wrong. */
export async function unlockLocalIdentity(passphrase: string): Promise<Uint8Array> {
  const db = await getDb()
  const record = await db.get('identity', RECORD_ID)
  if (!record) {
    throw new Error('No local identity is stored in this browser')
  }
  return decryptWithPassphrase(record.blob, passphrase)
}

export async function deleteLocalIdentity(): Promise<void> {
  const db = await getDb()
  await db.delete('identity', RECORD_ID)
}

/**
 * Builds a portable backup of the stored identity. Requires the passphrase even though the blob
 * is exported as-is (still encrypted): proving knowledge of it gates the export, and catches
 * exporting a backup the operator could never restore.
 */
export async function exportLocalIdentity(passphrase: string): Promise<IdentityBackup> {
  const db = await getDb()
  const record = await db.get('identity', RECORD_ID)
  if (!record) {
    throw new Error('No local identity is stored in this browser')
  }
  await decryptWithPassphrase(record.blob, passphrase) // throws on a wrong passphrase
  const [kiosks, relays] = await Promise.all([db.getAll('kiosks'), db.getAll('relays')])
  return {
    format: 'k1-portal-identity-backup',
    version: 2,
    pubkeyHex: record.pubkeyHex,
    label: record.label,
    createdAt: record.createdAt,
    blob: record.blob,
    kiosks,
    relays,
  }
}

/**
 * Normalizes both backup versions into the current shape. A `version: 1` file (from before
 * kiosks/relays were included) has no `kiosks`/`relays` keys at all -- those come back as empty
 * arrays rather than failing to parse, so an old backup still restores the identity it does have.
 */
function parseBackup(data: unknown): IdentityBackup {
  // `version` is typed loosely here (not IdentityBackup's literal `2`) since this is the raw,
  // unvalidated shape of *either* backup version this function accepts.
  const backup = data as (Partial<Omit<IdentityBackup, 'version'>> & { version?: unknown }) | null
  if (
    backup === null ||
    typeof backup !== 'object' ||
    backup.format !== 'k1-portal-identity-backup' ||
    (backup.version !== 1 && backup.version !== 2) ||
    typeof backup.pubkeyHex !== 'string' ||
    typeof backup.label !== 'string' ||
    typeof backup.createdAt !== 'number' ||
    backup.blob === null ||
    typeof backup.blob !== 'object'
  ) {
    throw new Error('This file is not a K1 Portal identity backup')
  }
  return {
    format: 'k1-portal-identity-backup',
    version: 2,
    pubkeyHex: backup.pubkeyHex,
    label: backup.label,
    createdAt: backup.createdAt,
    blob: backup.blob as EncryptedBlob,
    kiosks: Array.isArray(backup.kiosks) ? backup.kiosks : [],
    relays: Array.isArray(backup.relays) ? backup.relays : [],
  }
}

/**
 * Restores an identity from a backup file's parsed JSON, plus its known-kiosks and known-relays
 * registries (upserted -- see `restoreKiosks`/`restoreRelays` -- so this only ever adds to or
 * overwrites-in-place, never deletes, anything already in this browser). Decrypts with the given
 * passphrase (the one the backup was exported under) both to verify it and to check the key
 * matches the backup's claimed pubkey, then stores the record. Returns the secret key so the
 * caller can activate a signer immediately. Overwrites any identity already stored in this
 * browser.
 */
export async function importIdentityBackup(data: unknown, passphrase: string): Promise<Uint8Array> {
  const backup = parseBackup(data)
  let secretKey: Uint8Array
  try {
    secretKey = await decryptWithPassphrase(backup.blob, passphrase)
  } catch {
    throw new Error('Wrong passphrase for this backup (or the file is corrupted)')
  }
  if (getPublicKey(secretKey) !== backup.pubkeyHex) {
    throw new Error('Backup is inconsistent: the key inside does not match its stated public key')
  }
  const record: StoredIdentity = {
    id: RECORD_ID,
    pubkeyHex: backup.pubkeyHex,
    blob: backup.blob,
    label: backup.label,
    createdAt: backup.createdAt,
  }
  const db = await getDb()
  await db.put('identity', record)
  await Promise.all([restoreKiosks(backup.kiosks), restoreRelays(backup.relays)])
  return secretKey
}
