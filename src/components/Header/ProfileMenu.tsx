import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { signIn, signOut, useMe } from '../../community/me'
import { useProjects } from '../../projects/ProjectsContext'
import { Avatar } from '../../profile/Parts'
import { PersonIcon } from '../icons/icons'
import styles from './ProfileMenu.module.css'

const LINKS = [
  { to: '/profile', label: 'Profile' },
  { to: '/wishlist', label: 'Wishlist' },
  { to: '/projects', label: 'My projects' },
  { to: '/profile?tab=settings', label: 'Settings' },
]

/**
 * The profile badge in the header. Signed in: opens a small menu (Profile, Wishlist,
 * My projects, Settings, Sign out). Signed out: "Sign in" brings the demo account back.
 * The "Viewing as" caption under it is a separate button with its own menu.
 */
export function ProfileMenu() {
  const me = useMe()
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const { toast } = useProjects()

  useEffect(() => setOpen(false), [pathname, search])

  useEffect(() => {
    if (!open) return
    list.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        btn.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!me)
    return (
      <button
        type="button"
        className={styles.signIn}
        onClick={() => {
          signIn()
          toast({ text: 'Signed in as the demo account' })
        }}
      >
        <span className={styles.signInIcon} aria-hidden="true">
          <PersonIcon size={17} />
        </span>
        Sign in
      </button>
    )

  const onKey = (e: KeyboardEvent) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
    const items = Array.from(list.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
    const i = items.indexOf(document.activeElement as HTMLElement)
    const n = items.length
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : e.key === 'ArrowDown' ? (i + 1) % n : (i - 1 + n) % n
    e.preventDefault()
    items[next]?.focus()
  }

  return (
    <div
      ref={wrap}
      className={styles.wrap}
      onBlur={(e) => {
        if (open && !e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false)
      }}
    >
      <button
        ref={btn}
        type="button"
        className={styles.badge}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? 'profile-menu' : undefined}
        aria-label={`Profile menu, ${me.name}`}
        onClick={() => setOpen((v) => !v)}
      >
        <Avatar me={me} size={36} />
      </button>
      {open && (
        <div ref={list} id="profile-menu" className={styles.menu} role="menu" aria-label="Profile" onKeyDown={onKey}>
          <p className={styles.who} aria-hidden="true">
            {me.name}
          </p>
          {LINKS.map((l) => (
            <Link key={l.label} to={l.to} role="menuitem" className={styles.item} onClick={() => setOpen(false)}>
              {l.label}
            </Link>
          ))}
          <span className={styles.rule} aria-hidden="true" />
          <button
            type="button"
            role="menuitem"
            className={styles.item}
            onClick={() => {
              setOpen(false)
              signOut()
              toast({ text: 'Signed out' })
              btn.current?.focus()
              if (pathname === '/profile') navigate('/profile', { replace: true })
            }}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}
