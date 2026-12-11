import type { Role } from './tag'

/* What the landing says to each role from the welcome tag. Exploring and skipped share the default.
   The subline is the same for everyone; only the Try chips change by role. */

export const LANDING_SUBLINE = 'Describe what you’re making. Get the right fabric, with proof.'

type Copy = { chips: string[] }

const DEFAULT: Copy = {
  chips: ['a flowy garment for summer', 'a structured blazer under ₹600/m', 'small cuts for a jury sample'],
}

const BY_ROLE: Partial<Record<Role, Copy>> = {
  student: {
      chips: ['a flowy garment for my jury', 'small cuts under ₹400/m', 'why does Tencel drape so well?'],
  },
  brand: {
      chips: ['linen in bulk for a summer range', 'GOTS-certified cotton, 200 m', 'lead time under 3 weeks'],
  },
}

export const landingCopy = (role: Role | null): Copy => (role && BY_ROLE[role]) || DEFAULT
