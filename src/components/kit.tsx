import type { CSSProperties, ReactNode } from 'react'
import { assetUrl } from '../lib/assetUrl'

export type PillTone = 'ok' | 'neutral' | 'danger' | 'purple' | 'blue' | 'orange' | 'warn'

export function Pill({
  tone,
  dot,
  pulse,
  children,
}: {
  tone: PillTone
  /** Renders a leading status dot; 'auto' picks a color matching the tone. */
  dot?: boolean
  pulse?: boolean
  children: ReactNode
}) {
  const dotClass = tone === 'ok' ? 'dot-green' : tone === 'warn' ? 'dot-gold' : 'dot-idle'
  return (
    <span className={`pill pill-${tone}`}>
      {dot && <span className={`dot ${dotClass}${pulse ? ' dot-pulse' : ''}`} />}
      {children}
    </span>
  )
}

export function Dot({ color, pulse }: { color: 'green' | 'gray' | 'idle' | 'gold'; pulse?: boolean }) {
  return <span className={`dot dot-lg dot-${color}${pulse ? ' dot-pulse' : ''}`} />
}

/**
 * The kiosk's quick-glance photo. Always the stock K1 photo for now: per-kiosk
 * admin-provided photos are a confirmed requirement, but how a real photo travels from
 * kiosk to portal is an open protocol decision (kind-0 vs. encrypted channel -- see
 * STATUS.md "Open items"), so there is deliberately no upload/replace mechanism here yet.
 */
export function KioskPhoto({ size, style, className }: { size: number; style?: CSSProperties; className?: string }) {
  return (
    <img
      src={assetUrl('kiosk-photo.png')}
      alt=""
      className={className ? `kiosk-photo ${className}` : 'kiosk-photo'}
      style={{ width: size, height: size, ...style }}
    />
  )
}
