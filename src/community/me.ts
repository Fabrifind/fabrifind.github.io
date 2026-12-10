import { useSyncExternalStore } from 'react'
import type { Mode } from '../config/modes'
import type { Role } from './seed'

/**
 * "You", until there are real accounts: a name, a role and a city, kept in this
 * browser. Community posts and replies use it; the Profile page will build on it.
 * The current user is never verified in this prototype.
 */
export type Me = { name: string; role: Role; city: string }

export const ME_ID = 'me'
const KEY = 'fabrifind-me'
const listeners = new Set<() => void>()

function read(): Me | null {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as Partial<Me>
    return v && typeof v.name === 'string' && v.name.trim() ? { name: v.name, role: v.role ?? 'student', city: v.city ?? '' } : null
  } catch {
    return null
  }
}

let current: Me | null = typeof window === 'undefined' ? null : read()

export function getMe() {
  return current
}

export function setMe(me: Me) {
  current = { name: me.name.trim(), role: me.role, city: me.city.trim() }
  try {
    window.localStorage.setItem(KEY, JSON.stringify(current))
  } catch {
    /* storage off: you're remembered for this visit */
  }
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useMe = () => useSyncExternalStore(subscribe, getMe, getMe)

/** Roles you can give yourself (faculty and suppliers need verifying first). */
export const SELF_ROLES: Role[] = ['student', 'designer', 'brand']
/** Design Student → student; Brand & Designer → designer (brand is one click away). */
export const defaultRole = (mode: Mode): Role => (mode === 'student' ? 'student' : 'designer')

export const initialOf = (name: string) => name.trim().charAt(0).toUpperCase() || '?'
