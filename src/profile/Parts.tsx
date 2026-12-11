import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { initialOf, signIn, useSignedIn, type Me } from '../community/me'
import { PersonIcon } from '../components/icons/icons'
import styles from './Parts.module.css'

/* Small pieces shared by the Profile page, its edit panel and the header. */

/** The round picture: the uploaded photo, or the initial on burgundy. */
export function Avatar({ me, size, className = '' }: { me: Pick<Me, 'name' | 'photo'>; size: number; className?: string }) {
  return (
    <span className={`${styles.avatar} ${className}`} style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden="true">
      {me.photo ? <img src={me.photo} alt="" /> : initialOf(me.name)}
    </span>
  )
}

/** A photo file as a small square JPEG (center-cropped), so it fits in localStorage. */
export function photoFromFile(file: File, side = 280): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('not an image'))
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      const s = Math.min(img.naturalWidth, img.naturalHeight)
      const c = document.createElement('canvas')
      c.width = c.height = side
      c.getContext('2d')!.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, side, side)
      resolve(c.toDataURL('image/jpeg', 0.85))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('not an image'))
    }
    img.src = url
  })
}

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'

/**
 * A plain white panel over a dimmed page (full screen on phones).
 * Focus stays inside; Esc or a click outside closes it; focus goes back where it was.
 */
export function Dialog({
  labelledBy,
  onClose,
  children,
  size = 'wide',
}: {
  labelledBy: string
  onClose: () => void
  children: ReactNode
  size?: 'wide' | 'small'
}) {
  const card = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    const back = document.activeElement as HTMLElement | null
    const first =
      card.current?.querySelector<HTMLElement>('[data-autofocus]') ?? card.current?.querySelector<HTMLElement>(FOCUSABLE)
    first?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        close.current()
        return
      }
      if (e.key !== 'Tab' || !card.current) return
      const f = [...card.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null)
      if (!f.length) return
      const a = f[0]
      const z = f[f.length - 1]
      if (e.shiftKey && document.activeElement === a) {
        e.preventDefault()
        z.focus()
      } else if (!e.shiftKey && document.activeElement === z) {
        e.preventDefault()
        a.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    const html = document.documentElement
    const prev = html.style.overflow
    html.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      html.style.overflow = prev
      back?.focus?.()
    }
  }, [])

  return createPortal(
    <div className={styles.scrim} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <motion.div
        ref={card}
        className={`${styles.dialog} ${size === 'small' ? styles.small : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        initial={reduced ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduced ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </motion.div>
    </div>,
    document.body,
  )
}

/** Personal pages when signed out: "Sign in to see your wishlist." */
export function SignInGate({ what, children }: { what: string; children: ReactNode }) {
  const signedIn = useSignedIn()
  if (signedIn) return <>{children}</>
  return (
    <section className={styles.gate} aria-labelledby="gate-title">
      <span className={styles.gateIcon} aria-hidden="true">
        <PersonIcon size={26} />
      </span>
      <h1 id="gate-title" className={styles.gateTitle}>
        Sign in to see your <span className={styles.serif}>{what}.</span>
      </h1>
      <p className={styles.gateText}>You’re browsing as a guest. Sign in to pick up where you left off.</p>
      <button type="button" className={styles.solidBtn} onClick={signIn}>
        Sign in
      </button>
      <p className={styles.gateNote}>This is a prototype: Sign in opens the demo account, no password needed.</p>
    </section>
  )
}
