import type { Qty, Role } from './tag'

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

/** "How much fabric you usually need" swaps in the last chip. */
const BY_QTY: Partial<Record<Qty, string>> = {
  samples: 'sample cuts under 1 m',
  medium: 'cotton in 50 m lots',
  bulk: 'handloom cotton, 500 m',
}

export const landingCopy = (role: Role | null, qty: Qty | null = null): Copy => {
  const base = (role && BY_ROLE[role]) || DEFAULT
  const extra = qty && BY_QTY[qty]
  return extra && !base.chips.includes(extra) ? { chips: [...base.chips.slice(0, -1), extra] } : base
}
