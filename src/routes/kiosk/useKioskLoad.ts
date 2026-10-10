import { useCallback, useEffect, useRef, useState } from 'react'
import type { CommandResult } from '../../lib/commands'

export type LoadState<T> =
  | { kind: 'loading' }
  | { kind: 'ok'; data: T }
  | { kind: 'no-response' }
  | { kind: 'error'; message: string }

/**
 * Runs a read command once on mount and exposes reload. The fetcher is expected to wrap
 * `sendCommand` (so each tab decides its own method/params). A `timeout` maps to the
 * 'no-response' state -- deliberately ambiguous per the protocol's trust model.
 */
export function useKioskLoad<T>(fetcher: () => Promise<CommandResult<T>>): {
  state: LoadState<T>
  reload: () => void
  /** Replaces loaded data in place (e.g. after a mutation returned the fresh value). */
  setData: (data: T) => void
} {
  const [state, setState] = useState<LoadState<T>>({ kind: 'loading' })

  // Ref'd so `reload` stays stable across renders even when callers pass an inline closure.
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher

  const reload = useCallback(() => {
    setState({ kind: 'loading' })
    void fetcherRef.current().then((result) => {
      if (result.kind === 'ok') setState({ kind: 'ok', data: result.result })
      else if (result.kind === 'timeout') setState({ kind: 'no-response' })
      else setState({ kind: 'error', message: result.error })
    })
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  const setData = useCallback((data: T) => setState({ kind: 'ok', data }), [])

  return { state, reload, setData }
}
