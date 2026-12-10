import type { Post, Reply } from './seed'
import { token } from '../styles/token'

export type Sort = 'popular' | 'new' | 'unanswered'
export const SORTS: { id: Sort; label: string }[] = [
  { id: 'popular', label: 'Popular' },
  { id: 'new', label: 'New' },
  { id: 'unanswered', label: 'Unanswered' },
]
export const isSort = (v: unknown): v is Sort => SORTS.some((s) => s.id === v)

/** "just now", "5m", "2h", "1d", "3w" */
export function timeAgo(at: number, now = Date.now()) {
  const m = Math.max(0, Math.round((now - at) / 60000))
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}h`
  const d = Math.round(h / 24)
  if (d < 7) return `${d}d`
  return `${Math.round(d / 7)}w`
}

export type ReplyNode<R extends Reply = Reply> = R & { depth: number; children: ReplyNode<R>[] }

/** Replies nest up to three levels; anything deeper hangs off the third level. */
export const MAX_DEPTH = 2

export function buildTree<R extends Reply>(replies: R[]): ReplyNode<R>[] {
  const nodes = new Map<string, ReplyNode<R>>()
  replies.forEach((r) => nodes.set(r.id, { ...r, depth: 0, children: [] }))
  const roots: ReplyNode<R>[] = []
  const sorted = [...nodes.values()].sort((a, b) => a.at - b.at)
  for (const n of sorted) {
    const parent = n.parentId ? nodes.get(n.parentId) : undefined
    if (parent) parent.children.push(n)
    else roots.push(n)
  }
  const setDepth = (list: ReplyNode<R>[], d: number) =>
    list.forEach((n) => {
      n.depth = Math.min(d, MAX_DEPTH)
      setDepth(n.children, d + 1)
    })
  setDepth(roots, 0)
  return roots
}

/** A post's first lines for the feed card. */
export const preview = (p: Post) => p.text.split('\n\n')[0]

/** Downscale an image file so its long edge is at most `max` px; returns a JPEG data URL. */
export function downscale(file: File, max = 1200): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * k)
      canvas.height = Math.round(img.height * k)
      const ctx = canvas.getContext('2d')
      if (!ctx) return reject(new Error('no canvas'))
      ctx.fillStyle = token('--paper-card', '#FFFDF8')
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      resolve(canvas.toDataURL('image/jpeg', 0.8))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('not an image'))
    }
    img.src = url
  })
}

export const isUrl = (s: string) => {
  try {
    const u = new URL(s.trim())
    return u.protocol === 'https:' || u.protocol === 'http:'
  } catch {
    return false
  }
}

/** The page's own address for a post, for "share". */
export function postLink(id: string) {
  const path = `/community/post/${id}`
  return window.location.protocol === 'file:'
    ? `${window.location.href.split('#')[0]}#${path}`
    : `${window.location.origin}${import.meta.env.VITE_SITE_BASE.replace(/\/$/, '')}${path}`
}
