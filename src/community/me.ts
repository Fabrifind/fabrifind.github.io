import { useSyncExternalStore } from 'react'
import type { Mode } from '../config/modes'
import type { Role } from './seed'
import { DEMO_PROFILE } from '../data/demoUser'

/**
 * "You", until there are real accounts. Starts as the demo account (data/demoUser.ts);
 * edits on /profile are kept in this browser. Community posts and replies use it.
 * Sign out hides it (getMe() is null) without deleting anything; Sign in brings it back.
 * The current user is never verified in this prototype.
 *
 *   name       required
 *   role       student · designer · brand ("Viewing as" follows it, and the other way round)
 *   city       may be empty
 *   org        college (students) or brand name
 *   bio        up to BIO_MAX characters
 *   portfolio  a full link (https://…) or empty
 *   photo      a small JPEG data URL, or empty for the initial on burgundy
 */
export type Me = { name: string; role: Role; city: string; org: string; bio: string; portfolio: string; photo: string }

export const ME_ID = 'me'
export const BIO_MAX = 160
const KEY = 'fabrifind-me'
const OUT_KEY = 'fabrifind-signed-out'
const listeners = new Set<() => void>()

const DEFAULT_ME: Me = {
  name: DEMO_PROFILE.name,
  role: DEMO_PROFILE.role,
  city: DEMO_PROFILE.city,
  org: DEMO_PROFILE.org,
  bio: DEMO_PROFILE.bio,
  portfolio: DEMO_PROFILE.portfolio,
  photo: '',
}

const str = (v: unknown, fallback: string) => (typeof v === 'string' ? v : fallback)

function read(): Me {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return DEFAULT_ME
    const v = JSON.parse(raw) as Partial<Me>
    if (!v || typeof v.name !== 'string' || !v.name.trim()) return DEFAULT_ME
    return {
      name: v.name,
      role: v.role ?? DEFAULT_ME.role,
      city: str(v.city, ''),
      // saved before the profile existed: fill the new fields from the demo account
      org: str(v.org, DEFAULT_ME.org),
      bio: str(v.bio, DEFAULT_ME.bio),
      portfolio: str(v.portfolio, DEFAULT_ME.portfolio),
      photo: str(v.photo, ''),
    }
  } catch {
    return DEFAULT_ME
  }
}

const readOut = () => {
  try {
    return window.localStorage.getItem(OUT_KEY) === '1'
  } catch {
    return false
  }
}

let profile: Me = typeof window === 'undefined' ? DEFAULT_ME : read()
let signedOut = typeof window === 'undefined' ? false : readOut()
let current: Me | null = signedOut ? null : profile

const emit = () => {
  current = signedOut ? null : profile
  listeners.forEach((l) => l())
}

/** You, or null when signed out. */
export function getMe() {
  return current
}

/** Saving a profile (here or from a Community post) also signs you in. */
export function setMe(me: Partial<Me> & Pick<Me, 'name' | 'role' | 'city'>) {
  profile = {
    ...profile,
    ...me,
    name: me.name.trim(),
    city: me.city.trim(),
    ...(me.org !== undefined && { org: me.org.trim() }),
    ...(me.bio !== undefined && { bio: me.bio.trim() }),
    ...(me.portfolio !== undefined && { portfolio: me.portfolio.trim() }),
  }
  try {
    window.localStorage.setItem(KEY, JSON.stringify(profile))
  } catch {
    /* storage off (or a photo too big): you're remembered for this visit */
  }
  if (signedOut) setSignedOut(false)
  else emit()
}

function setSignedOut(v: boolean) {
  signedOut = v
  try {
    if (v) window.localStorage.setItem(OUT_KEY, '1')
    else window.localStorage.removeItem(OUT_KEY)
  } catch {
    /* storage off */
  }
  emit()
}

/** The demo account comes straight back: no password in this prototype. */
export const signIn = () => setSignedOut(false)
export const signOut = () => setSignedOut(true)

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useMe = () => useSyncExternalStore(subscribe, getMe, getMe)
export const useSignedIn = () => useMe() !== null

/** The header's "Viewing as" and the profile role are one setting: keep the role in step with the view. */
export function syncRoleToView(view: Mode) {
  if (view === 'student' ? profile.role === 'student' : profile.role === 'designer' || profile.role === 'brand') return
  profile = { ...profile, role: view === 'student' ? 'student' : 'brand' }
  try {
    window.localStorage.setItem(KEY, JSON.stringify(profile))
  } catch {
    /* storage off */
  }
  emit()
}

/** student → student; designer and brand → brand */
export const viewOfRole = (r: Role): Mode => (r === 'student' ? 'student' : 'brand')

/** Roles you can give yourself (faculty and suppliers need verifying first). */
export const SELF_ROLES: Role[] = ['student', 'designer', 'brand']
/** Design Student → student; Brand & Designer → designer (brand is one click away). */
export const defaultRole = (mode: Mode): Role => (mode === 'student' ? 'student' : 'designer')

export const initialOf = (name: string) => name.trim().charAt(0).toUpperCase() || '?'
