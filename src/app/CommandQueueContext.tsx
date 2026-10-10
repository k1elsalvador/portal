import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { CommandQueueContext, useCommandQueue, type CommandQueueValue, type QueueToast } from './commandQueue'
import { useT } from '../lib/i18n/LocaleContext'
import commandQueueDict from '../lib/i18n/dict/commandQueue'
import commonDict from '../lib/i18n/dict/common'

interface QueuedCommand {
  id: number
  label: string
}

const TOAST_AUTO_DISMISS_MS = 8_000

export function CommandQueueProvider({ children }: { children: ReactNode }) {
  const [queued, setQueued] = useState<QueuedCommand[]>([])
  const [toasts, setToasts] = useState<QueueToast[]>([])
  const nextId = useRef(1)
  const t = useT(commandQueueDict)

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const pushToast = useCallback(
    (title: string, body: string, tone: QueueToast['tone']) => {
      const id = nextId.current++
      setToasts((prev) => [...prev, { id, title, body, tone }])
      // Queued toasts stay until dismissed or resolved -- "still pending" is exactly what
      // they exist to say. Outcome toasts self-expire.
      if (tone !== 'queued') {
        setTimeout(() => dismissToast(id), TOAST_AUTO_DISMISS_MS)
      }
      return id
    },
    [dismissToast],
  )

  const notify = useCallback(
    (title: string, body: string, tone: QueueToast['tone'] = 'ok') => {
      pushToast(title, body, tone)
    },
    [pushToast],
  )

  const trackDeferred = useCallback(
    (label: string) => {
      const id = nextId.current++
      setQueued((prev) => [...prev, { id, label }])
      const toastId = pushToast(t.queuedTitle(label), t.queuedBody, 'queued')
      const finish = () => {
        setQueued((prev) => prev.filter((q) => q.id !== id))
        dismissToast(toastId)
      }
      return {
        succeeded() {
          finish()
          pushToast(t.appliedTitle(label), t.appliedBody, 'ok')
        },
        failed(message: string) {
          finish()
          pushToast(t.failedTitle(label), message, 'error')
        },
      }
    },
    [pushToast, dismissToast, t],
  )

  const value = useMemo<CommandQueueValue>(
    () => ({ queuedCount: queued.length, toasts, dismissToast, trackDeferred, notify }),
    [queued.length, toasts, dismissToast, trackDeferred, notify],
  )

  return <CommandQueueContext.Provider value={value}>{children}</CommandQueueContext.Provider>
}

export function ToastStack() {
  const { toasts, dismissToast } = useCommandQueue()
  const t = useT(commonDict)
  if (toasts.length === 0) return null
  return (
    <div className="toast-stack">
      {toasts.map((toast) => (
        <div key={toast.id} className="toast">
          <span
            className={`dot ${toast.tone === 'queued' ? 'dot-gold dot-pulse' : toast.tone === 'ok' ? 'dot-green' : 'dot-idle'}`}
            style={{ marginTop: 4, width: 9, height: 9 }}
          />
          <div className="toast-body">
            <strong>{toast.title}</strong>
            <br />
            <span>{toast.body}</span>
          </div>
          <button type="button" className="toast-close" onClick={() => dismissToast(toast.id)} aria-label={t.dismiss}>
            ✕
          </button>
        </div>
      ))}
    </div>
  )
}
