import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { generateSecretKey } from 'nostr-tools'
import type { Signer } from '../lib/identity'
import {
  createLocalKeySigner,
  createNip07Signer,
  decodeNsec,
  deleteLocalIdentity,
  getStoredIdentityMeta,
  importIdentityBackup,
  isNip07Available,
  npubFromHex,
  saveLocalIdentity,
  unlockLocalIdentity,
} from '../lib/identity'

export type IdentityState =
  | { status: 'loading' }
  | { status: 'none' }
  | { status: 'locked'; label: string; pubkeyHex: string }
  | {
      status: 'unlocked'
      signer: Signer
      pubkeyHex: string
      npub: string
      source: 'local' | 'nip07'
      /** Set at creation for a local identity, fixed from then on -- see the read-only note on
       * the settings page for why. Undefined for a NIP-07 signer (no such concept there). */
      label: string | undefined
      /** True for a key generated or imported in this page load and held in memory only -- it is
       * not in IndexedDB yet, so a reload loses it. See startEphemeral/protectEphemeral. */
      unsaved?: boolean
    }

interface IdentityContextValue {
  state: IdentityState
  hasNip07: boolean
  /** Resolves with the unlocked signer, so a caller can use it before React re-renders. */
  unlock(passphrase: string): Promise<Signer>
  createNew(passphrase: string, label: string): Promise<void>
  importNsec(nsec: string, passphrase: string, label: string): Promise<void>
  importBackup(fileText: string, passphrase: string): Promise<void>
  connectNip07(): Promise<void>
  /**
   * Generates a new key (or takes the given nsec) and holds it in memory only, unlocked, with no
   * passphrase yet -- lets the enroll flow send its request first and ask for the passphrase once
   * the kiosk approves. A reload before protectEphemeral() loses the key.
   */
  startEphemeral(nsec?: string): Promise<void>
  /** Encrypts the in-memory key with the passphrase and stores it. */
  protectEphemeral(passphrase: string, label: string): Promise<void>
  lock(): void
  forgetLocalIdentity(): Promise<void>
}

const IdentityContext = createContext<IdentityContextValue | undefined>(undefined)

export function IdentityProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<IdentityState>({ status: 'loading' })
  const [hasNip07, setHasNip07] = useState(isNip07Available())
  const pendingKeyRef = useRef<Uint8Array | undefined>(undefined)

  useEffect(() => {
    void refreshFromStorage()

    // Some NIP-07 extensions inject window.nostr shortly after page load rather than before it,
    // so poll briefly instead of only checking once on mount.
    let attempts = 0
    const interval = setInterval(() => {
      attempts += 1
      if (isNip07Available()) {
        setHasNip07(true)
        clearInterval(interval)
      } else if (attempts >= 6) {
        clearInterval(interval)
      }
    }, 300)
    return () => clearInterval(interval)
  }, [])

  async function refreshFromStorage() {
    try {
      // Race against a timeout, not just try/catch a rejection: an IndexedDB open() blocked by a
      // stale tab still on an older schema version doesn't reject, it just never settles (see the
      // `blocking`/`blocked` comment in storage/db.ts). Without this, that hang left the whole app
      // stuck on the 'loading' screen forever, with no error, no console output visible to a user
      // who wasn't looking, and no way out short of manually closing every other tab.
      const metaPromise = getStoredIdentityMeta()
      metaPromise.catch(() => {}) // avoid an unhandled rejection if this loses the race below and settles later
      const meta = await Promise.race([
        metaPromise,
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timed out reading local storage')), 8000)),
      ])
      setState(meta ? { status: 'locked', label: meta.label, pubkeyHex: meta.pubkeyHex } : { status: 'none' })
    } catch (err) {
      // Falling back to 'none' loses nothing that isn't already lost: if storage is unusable or
      // unreachable, there was no way to reach a stored identity anyway.
      console.error('[identity] failed to read stored identity, falling back to no-identity state', err)
      setState({ status: 'none' })
    }
  }

  const activateSigner = useCallback(async (signer: Signer, source: 'local' | 'nip07', label?: string, unsaved?: boolean) => {
    const pubkeyHex = await signer.getPublicKey()
    setState({ status: 'unlocked', signer, pubkeyHex, npub: npubFromHex(pubkeyHex), source, label, unsaved })
  }, [])

  const unlock = useCallback(
    async (passphrase: string) => {
      const secretKey = await unlockLocalIdentity(passphrase)
      // unlock() only takes a passphrase, so the label (already shown on the 'locked' welcome-
      // back card) is re-read from storage here rather than threaded through as a param.
      const meta = await getStoredIdentityMeta()
      const signer = createLocalKeySigner(secretKey)
      await activateSigner(signer, 'local', meta?.label)
      return signer
    },
    [activateSigner],
  )

  const createNew = useCallback(
    async (passphrase: string, label: string) => {
      const secretKey = generateSecretKey()
      await saveLocalIdentity(secretKey, passphrase, label)
      pendingKeyRef.current = undefined
      await activateSigner(createLocalKeySigner(secretKey), 'local', label)
    },
    [activateSigner],
  )

  const importNsec = useCallback(
    async (nsec: string, passphrase: string, label: string) => {
      const secretKey = decodeNsec(nsec)
      await saveLocalIdentity(secretKey, passphrase, label)
      pendingKeyRef.current = undefined
      await activateSigner(createLocalKeySigner(secretKey), 'local', label)
    },
    [activateSigner],
  )

  const importBackup = useCallback(
    async (fileText: string, passphrase: string) => {
      let parsed: unknown
      try {
        parsed = JSON.parse(fileText)
      } catch {
        throw new Error('This file is not a K1 Portal identity backup')
      }
      const secretKey = await importIdentityBackup(parsed, passphrase)
      const meta = await getStoredIdentityMeta()
      pendingKeyRef.current = undefined
      await activateSigner(createLocalKeySigner(secretKey), 'local', meta?.label)
    },
    [activateSigner],
  )

  const connectNip07 = useCallback(async () => {
    pendingKeyRef.current = undefined
    await activateSigner(createNip07Signer(), 'nip07')
  }, [activateSigner])

  const startEphemeral = useCallback(
    async (nsec?: string) => {
      const secretKey = nsec ? decodeNsec(nsec) : generateSecretKey()
      pendingKeyRef.current = secretKey
      await activateSigner(createLocalKeySigner(secretKey), 'local', undefined, true)
    },
    [activateSigner],
  )

  const protectEphemeral = useCallback(
    async (passphrase: string, label: string) => {
      const secretKey = pendingKeyRef.current
      if (!secretKey) throw new Error('There is no unsaved key to protect')
      await saveLocalIdentity(secretKey, passphrase, label)
      pendingKeyRef.current = undefined
      await activateSigner(createLocalKeySigner(secretKey), 'local', label)
    },
    [activateSigner],
  )

  const lock = useCallback(() => {
    // Locking would drop a key that exists nowhere but this page's memory.
    if (pendingKeyRef.current) return
    void refreshFromStorage()
  }, [])

  const forgetLocalIdentity = useCallback(async () => {
    await deleteLocalIdentity()
    pendingKeyRef.current = undefined
    setState({ status: 'none' })
  }, [])

  const value = useMemo<IdentityContextValue>(
    () => ({
      state,
      hasNip07,
      unlock,
      createNew,
      importNsec,
      importBackup,
      connectNip07,
      startEphemeral,
      protectEphemeral,
      lock,
      forgetLocalIdentity,
    }),
    [state, hasNip07, unlock, createNew, importNsec, importBackup, connectNip07, startEphemeral, protectEphemeral, lock, forgetLocalIdentity],
  )

  return <IdentityContext.Provider value={value}>{children}</IdentityContext.Provider>
}

export function useIdentity(): IdentityContextValue {
  const ctx = useContext(IdentityContext)
  if (!ctx) throw new Error('useIdentity must be used within an IdentityProvider')
  return ctx
}
