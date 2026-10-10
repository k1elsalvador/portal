import { useState } from 'react'
import type { CSSProperties } from 'react'
import { identityAvatarColor, identityAvatarLetters, npubFromHex } from '../lib/identity'
import { useT } from '../lib/i18n/LocaleContext'
import identityAvatarDict from '../lib/i18n/dict/identityAvatar'

/** The identity circle: last 2 letters of the npub on a color derived from the pubkey. */
export function IdentityAvatar({
  pubkeyHex,
  size,
  style,
  className,
}: {
  pubkeyHex: string
  size: number
  style?: CSSProperties
  className?: string
}) {
  return (
    <span
      className={className ? `topbar-id-avatar ${className}` : 'topbar-id-avatar'}
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.34),
        color: '#fff',
        background: identityAvatarColor(pubkeyHex),
        flexShrink: 0,
        ...style,
      }}
    >
      {identityAvatarLetters(npubFromHex(pubkeyHex))}
    </span>
  )
}

/**
 * The npub with its last 2 characters in bold, so it is visible that those 2 characters are what
 * the identity circle shows. Shortened by default (first 10, an ellipsis, last 6); tapping it
 * toggles the full npub, which wraps rather than truncating when the container is narrow.
 */
export function HighlightedNpub({ pubkeyHex }: { pubkeyHex: string }) {
  const [expanded, setExpanded] = useState(false)
  const t = useT(identityAvatarDict)
  const npub = npubFromHex(pubkeyHex)
  return (
    <button
      type="button"
      className="npub-toggle mono"
      aria-expanded={expanded}
      title={expanded ? t.showShort : t.showFull}
      onClick={() => setExpanded((v) => !v)}
    >
      {expanded ? npub.slice(0, -2) : `${npub.slice(0, 10)}…${npub.slice(-6, -2)}`}
      <b>{npub.slice(-2)}</b>
    </button>
  )
}
