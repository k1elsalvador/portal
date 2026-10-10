/** Small display formatters shared across screens (kept out of component files for fast refresh). */

/** Shortened npub for chips/cards: npub1abcd…wxyz */
export function shortNpub(npub: string): string {
  if (npub.length <= 16) return npub
  return `${npub.slice(0, 9)}…${npub.slice(-4)}`
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${bytes} B`
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.round(ms / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export function formatAgo(ms: number): string {
  const s = Math.round(ms / 1000)
  if (s < 60) return `${s}s ago`
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 48) return `${h} h ago`
  return `${Math.round(h / 24)} days ago`
}

// Accepts null/undefined: DTO fields typed `number | null` can also arrive as undefined
// when a kiosk's JSON serializer omits empty fields entirely.
export function formatSats(sats: number | null | undefined): string {
  if (sats == null || Number.isNaN(sats)) return '—'
  return sats.toLocaleString('en-US')
}
