import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { EncryptedBlob } from '../identity/passphraseCrypto'

export interface StoredIdentity {
  /** Fixed key, single row: there is only ever one local identity per browser profile. */
  id: 'default'
  pubkeyHex: string
  blob: EncryptedBlob
  label: string
  createdAt: number
}

export interface KioskRecord {
  pubkeyHex: string
  label: string
  relays: string[]
  cachedStatus?: unknown
  cachedStatusAt?: number
  addedAt: number
}

/**
 * A relay this portal has ever seen referenced by some kiosk, plus whether the portal should
 * currently use it. This is deliberately separate from `KioskRecord.relays` -- that field stays
 * the kiosk-side reference (which relays a given kiosk itself is configured to use), untouched by
 * this. `enabled` is a portal-only override: turning a relay off here means the portal skips it
 * even for a kiosk that still lists it.
 */
export interface RelayRecord {
  url: string
  enabled: boolean
  addedAt: number
}

interface AppDB extends DBSchema {
  identity: {
    key: string
    value: StoredIdentity
  }
  kiosks: {
    key: string
    value: KioskRecord
  }
  relays: {
    key: string
    value: RelayRecord
  }
}

let dbPromise: Promise<IDBPDatabase<AppDB>> | undefined

const LOG_PREFIX = '[storage]'

export function getDb(): Promise<IDBPDatabase<AppDB>> {
  dbPromise ??= openDB<AppDB>('k1-nostr-client', 2, {
    // Existence-checked rather than keyed off oldVersion, so this stays correct however far a
    // given browser's stored version has drifted (fresh DB, v1 from before the relays store
    // existed, or already-current) without needing a version-by-version migration chain.
    upgrade(db) {
      if (!db.objectStoreNames.contains('identity')) db.createObjectStore('identity', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('kiosks')) db.createObjectStore('kiosks', { keyPath: 'pubkeyHex' })
      if (!db.objectStoreNames.contains('relays')) db.createObjectStore('relays', { keyPath: 'url' })
    },
    // Without these, a version bump (like v1 -> v2 above) can hang forever rather than fail
    // loudly: IndexedDB blocks a higher-version open() until every other connection to the same
    // DB closes, and a stale tab running the old JS bundle never closes its own connection on its
    // own. Reproduced after deploying the v2 change with an old tab of this site still open
    // elsewhere in the same browser -- the new tab sat on IdentityProvider's 'loading' state
    // indefinitely, with no error, since `openDB()`'s promise itself never settled.
    blocking(currentVersion, blockedVersion) {
      // We're the OLD connection, and a NEWER tab wants to upgrade -- get out of its way instead
      // of blocking it forever. Any in-flight operation on this connection will now fail, but
      // there's nothing this stale tab could safely do with an out-of-date DB anyway.
      console.warn(`${LOG_PREFIX} closing this connection so a newer tab (v${blockedVersion}) can upgrade from v${currentVersion}`)
      dbPromise?.then((db) => db.close())
    },
    blocked(currentVersion, blockedVersion) {
      console.warn(
        `${LOG_PREFIX} waiting on another open tab (still on v${currentVersion}) before upgrading to v${blockedVersion} -- close other tabs of this site if this doesn't resolve on its own`,
      )
    },
  })
  return dbPromise
}
