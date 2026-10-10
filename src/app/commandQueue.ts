import { createContext, useContext } from 'react'

/**
 * Portal-wide tracking of gated commands a kiosk has acked as *deferred* (accepted, applies
 * whenever it next reaches its Home Screen -- possibly much later). Screens report the
 * deferral via `trackDeferred` and its resolution via the returned handle; the top bar
 * shows a live "N queued" chip and a toast narrates each transition, so a queued save stays
 * visible even after navigating away from the screen that sent it.
 */

export interface QueueToast {
  id: number
  title: string
  body: string
  tone: 'queued' | 'ok' | 'error'
}

export interface CommandQueueValue {
  queuedCount: number
  toasts: QueueToast[]
  dismissToast(id: number): void
  /** Call when a command acks as deferred. Resolve with the final outcome when it lands. */
  trackDeferred(label: string): { succeeded(): void; failed(message: string): void }
  /** One-off toast without queue tracking (e.g. immediate success worth confirming). */
  notify(title: string, body: string, tone?: QueueToast['tone']): void
}

export const CommandQueueContext = createContext<CommandQueueValue | undefined>(undefined)

export function useCommandQueue(): CommandQueueValue {
  const ctx = useContext(CommandQueueContext)
  if (!ctx) throw new Error('useCommandQueue must be used within a CommandQueueProvider')
  return ctx
}
