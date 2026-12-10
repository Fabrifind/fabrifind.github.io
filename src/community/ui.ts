import { createContext, useContext } from 'react'

/** Page-level actions the Community page offers its parts. */
export type CommunityUI = {
  /** open someone's profile drawer */
  openProfile: (personId: string) => void
  /** run `then` once we know who you are (asks for your name and city the first time) */
  requireMe: (then: () => void) => void
  /** switch the centre column */
  goTab: (tab: 'stories' | 'connect' | 'mentors') => void
}

export const CommunityUIContext = createContext<CommunityUI | null>(null)

export const useCommunityUI = () => {
  const ctx = useContext(CommunityUIContext)
  if (!ctx) throw new Error('useCommunityUI must be used on the Community page')
  return ctx
}
