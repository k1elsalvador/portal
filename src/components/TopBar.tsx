import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useIdentity } from '../app/IdentityContext'
import { useCommandQueue } from '../app/commandQueue'
import { shortNpub } from '../lib/format'
import { assetUrl } from '../lib/assetUrl'
import { LOCALES, LOCALE_LABELS, useLocale, useT } from '../lib/i18n/LocaleContext'
import topBarDict from '../lib/i18n/dict/topBar'

export function TopBar() {
  const { state } = useIdentity()
  const { queuedCount } = useCommandQueue()
  const t = useT(topBarDict)

  return (
    <header className="topbar">
      <img src={assetUrl('k1-logo.png')} alt="K1" className="topbar-logo" />
      <Link to="/" className="topbar-title">
        K1 Portal
      </Link>
      <div className="topbar-spacer" />
      <LocaleSwitch label={t.languageLabel} />
      {queuedCount > 0 && (
        <span className="topbar-queued">
          <span className="dot dot-gold dot-pulse" />
          {t.queuedCount(queuedCount)}
        </span>
      )}
      {state.status === 'unlocked' && <IdentityMenu npub={state.npub} label={state.label} />}
    </header>
  )
}

function LocaleSwitch({ label }: { label: string }) {
  const { locale, setLocale } = useLocale()
  return (
    <div className="topbar-locale" role="group" aria-label={label}>
      {LOCALES.map((code) => (
        <button
          key={code}
          type="button"
          className={`topbar-locale-btn${locale === code ? ' active' : ''}`}
          title={LOCALE_LABELS[code]}
          aria-pressed={locale === code}
          onClick={() => setLocale(code)}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  )
}

function IdentityMenu({ npub, label }: { npub: string; label: string | undefined }) {
  const { lock } = useIdentity()
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const t = useT(topBarDict)

  useEffect(() => {
    if (!open) return
    function onPointerDown(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const close = () => setOpen(false)

  return (
    <div className="topbar-id-wrap" ref={wrapRef}>
      <button
        type="button"
        className="topbar-id"
        title={t.yourOperatorIdentity}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="topbar-id-avatar">OP</span>
        <span className="topbar-id-npub hide-mobile" style={label ? undefined : { fontFamily: 'var(--mono)' }}>
          {label || shortNpub(npub)}
        </span>
        <span className="topbar-id-caret">{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <div className="topbar-id-menu" role="menu">
          <Link className="topbar-id-menu-item" to="/settings" role="menuitem" onClick={close}>
            {t.operatorIdentity}
          </Link>
          <Link className="topbar-id-menu-item" to="/settings/relays" role="menuitem" onClick={close}>
            {t.nostrRelays}
          </Link>
          <Link className="topbar-id-menu-item" to="/settings/about" role="menuitem" onClick={close}>
            {t.aboutPortal}
          </Link>
          <div className="topbar-id-menu-divider" />
          <button
            type="button"
            className="topbar-id-menu-item topbar-id-menu-item-danger"
            role="menuitem"
            onClick={() => {
              close()
              lock()
            }}
          >
            {t.lockIdentity}
          </button>
        </div>
      )}
    </div>
  )
}
