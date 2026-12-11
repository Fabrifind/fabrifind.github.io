import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  SEED_HELPFUL,
  SEED_POSTS,
  SEED_REPLIES,
  personById,
  type Format,
  type Post,
  type Reply,
  type Role,
} from './seed'
import { ME_ID, getMe } from './me'

const KEY = 'fabrifind-community'

/** A mentor session request (demo: nothing leaves the browser). */
export type MentorRequest = {
  id: string
  mentorId: string
  topic: string
  need: string
  format: Format
  times: string
  sentAt: string
  status: 'requested'
}

/** Your own posts and replies carry a copy of who you were when you wrote them. */
export type AuthorSnap = { name: string; role: Role; city: string }
export type MyPost = Post & { author: AuthorSnap }
export type MyReply = Reply & { author: AuthorSnap }

type Stored = {
  posts: MyPost[]
  replies: MyReply[]
  /** ids of posts and replies you marked useful */
  votes: string[]
  saved: string[]
  following: string[]
  connected: string[]
  requests: MentorRequest[]
  /** your questions: post id → the reply you marked helpful */
  helpful: Record<string, string>
}

const EMPTY: Stored = {
  posts: [],
  replies: [],
  votes: [],
  saved: [],
  following: [],
  connected: [],
  requests: [],
  helpful: {},
}

function read(): Stored {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return EMPTY
    const v = JSON.parse(raw) as Partial<Stored>
    return { ...EMPTY, ...v }
  } catch {
    return EMPTY
  }
}

export type Author = {
  id: string
  name: string
  role: Role
  city: string
  verified: boolean
  tint: 'rose' | 'sage'
}

type Toast = { id: number; text: string }

type Value = {
  posts: (Post | MyPost)[]
  /** your own posts and replies, newest post first (the profile's Activity tab) */
  myPosts: MyPost[]
  myReplies: MyReply[]
  repliesFor: (postId: string) => (Reply | MyReply)[]
  replyCount: (postId: string) => number
  authorOf: (item: Post | Reply) => Author
  usefulCount: (item: Post | Reply) => number
  voted: (id: string) => boolean
  toggleVote: (id: string) => void
  isSaved: (id: string) => boolean
  toggleSave: (id: string) => void
  /** the reply marked helpful by the asker, if any */
  helpfulReply: (postId: string) => string | undefined
  markHelpful: (postId: string, replyId: string) => void
  addPost: (p: Omit<Post, 'id' | 'at' | 'authorId' | 'useful'>) => MyPost | null
  addReply: (postId: string, parentId: string | null, text: string) => MyReply | null
  isFollowing: (id: string) => boolean
  toggleFollow: (id: string) => void
  isConnected: (id: string) => boolean
  connect: (id: string) => void
  requests: MentorRequest[]
  sendRequest: (r: Omit<MentorRequest, 'id' | 'sentAt' | 'status'>) => MentorRequest
  toast: Toast | null
  showToast: (text: string) => void
  /** read out by the page's polite live region */
  announcement: string
  announce: (text: string) => void
}

const CommunityContext = createContext<Value | null>(null)

export const useCommunity = () => {
  const ctx = useContext(CommunityContext)
  if (!ctx) throw new Error('useCommunity must be used inside CommunityProvider')
  return ctx
}

const uid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

/** Example community content plus everything you do with it, remembered in this browser. */
export function CommunityProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<Stored>(read)
  const [toast, setToast] = useState<Toast | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const timer = useRef<number>()
  const failed = useRef(false)

  const showToast = useCallback((text: string) => {
    window.clearTimeout(timer.current)
    setToast({ id: Date.now(), text })
    timer.current = window.setTimeout(() => setToast(null), 2600)
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(store))
      failed.current = false
    } catch {
      // usually a full quota from a large image; keep going for this visit
      if (!failed.current) showToast('Couldn’t save in this browser. Your changes last for this visit.')
      failed.current = true
    }
  }, [store, showToast])

  const announce = useCallback((text: string) => {
    // clear first so the same sentence is read again
    setAnnouncement('')
    window.setTimeout(() => setAnnouncement(text), 30)
  }, [])

  const toggleIn = (key: 'votes' | 'saved' | 'following', id: string) =>
    setStore((s) => ({ ...s, [key]: s[key].includes(id) ? s[key].filter((x) => x !== id) : [...s[key], id] }))

  const value = useMemo<Value>(() => {
    const posts = [...store.posts, ...SEED_POSTS]
    const replies = [...SEED_REPLIES, ...store.replies]
    const helpful = { ...SEED_HELPFUL, ...store.helpful }

    const authorOf = (item: Post | Reply): Author => {
      if ('author' in item && item.authorId === ME_ID) {
        const a = (item as MyPost | MyReply).author
        return { id: ME_ID, name: a.name, role: a.role, city: a.city, verified: false, tint: 'rose' }
      }
      const p = personById(item.authorId)
      return p
        ? { id: p.id, name: p.name, role: p.role, city: p.city, verified: p.verified, tint: p.tint }
        : { id: item.authorId, name: 'Someone', role: 'student', city: '', verified: false, tint: 'rose' }
    }

    const snap = (): AuthorSnap | null => {
      const me = getMe()
      return me ? { name: me.name, role: me.role, city: me.city } : null
    }

    return {
      posts,
      myPosts: store.posts,
      myReplies: store.replies,
      repliesFor: (postId) => replies.filter((r) => r.postId === postId),
      replyCount: (postId) => replies.filter((r) => r.postId === postId).length,
      authorOf,
      usefulCount: (item) => item.useful + (store.votes.includes(item.id) ? 1 : 0),
      voted: (id) => store.votes.includes(id),
      toggleVote: (id) => toggleIn('votes', id),
      isSaved: (id) => store.saved.includes(id),
      toggleSave: (id) => toggleIn('saved', id),
      helpfulReply: (postId) => helpful[postId],
      markHelpful: (postId, replyId) =>
        setStore((s) => {
          const next = { ...s.helpful }
          if (next[postId] === replyId) delete next[postId]
          else next[postId] = replyId
          return { ...s, helpful: next }
        }),
      addPost: (p) => {
        const author = snap()
        if (!author) return null
        const post: MyPost = { ...p, id: uid('post'), at: Date.now(), authorId: ME_ID, useful: 0, author }
        setStore((s) => ({ ...s, posts: [post, ...s.posts] }))
        return post
      },
      addReply: (postId, parentId, text) => {
        const author = snap()
        if (!author) return null
        const reply: MyReply = { id: uid('reply'), postId, parentId, authorId: ME_ID, at: Date.now(), text, useful: 0, author }
        setStore((s) => ({ ...s, replies: [...s.replies, reply] }))
        return reply
      },
      isFollowing: (id) => store.following.includes(id),
      toggleFollow: (id) => toggleIn('following', id),
      isConnected: (id) => store.connected.includes(id),
      connect: (id) => setStore((s) => (s.connected.includes(id) ? s : { ...s, connected: [...s.connected, id] })),
      requests: store.requests,
      sendRequest: (r) => {
        const req: MentorRequest = { ...r, id: uid('mreq'), sentAt: new Date().toISOString(), status: 'requested' }
        setStore((s) => ({ ...s, requests: [req, ...s.requests] }))
        return req
      },
      toast,
      showToast,
      announcement,
      announce,
    }
  }, [store, toast, showToast, announcement, announce])

  return <CommunityContext.Provider value={value}>{children}</CommunityContext.Provider>
}
