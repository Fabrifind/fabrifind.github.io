// Which evidence claims back up which line on the profile page.
// Numbers are indexes into that material's `evidence` list in /data/materials.json.
// Only clear matches are listed; a claim that fits no single line stays in the
// sources list only.

export type RowKey =
  | 'composition'
  | 'gsm'
  | 'drape'
  | 'breathability'
  | 'handFeel'
  | 'care'
  | 'price'
  | 'smallestBuy'
  | 'availableInIndia'
  | 'bulkMOQ'
  | 'leadTime'
  | 'garments'
  | 'techniques'
  | 'avoid'
  | 'issues'
  | 'process'
  | 'endOfLife'
  | 'certifications'

export const EVIDENCE_LINKS: Record<string, Partial<Record<RowKey, number[]>>> = {
  tencel: { process: [0, 1], certifications: [2], availableInIndia: [3], drape: [4], handFeel: [4] },
  hemp: { availableInIndia: [2, 3], drape: [4], handFeel: [4] },
  linen: { process: [0, 1], availableInIndia: [2], drape: [3], handFeel: [3] },
  'organic-cotton': { availableInIndia: [0, 1], certifications: [2, 3], drape: [4], handFeel: [4] },
  banana: { process: [0, 1, 3], availableInIndia: [2], drape: [4], handFeel: [4] },
  cupro: { composition: [0], certifications: [1], availableInIndia: [2], endOfLife: [3], drape: [4], handFeel: [4] },
  'eri-silk': { process: [0], availableInIndia: [1, 2], drape: [4], handFeel: [4] },
  'handloom-cotton': { certifications: [0, 1], care: [2], drape: [3], handFeel: [3] },
  modal: { composition: [0], handFeel: [1, 3], availableInIndia: [2], drape: [3] },
  lotus: { smallestBuy: [0], process: [1, 2], drape: [3], handFeel: [3] },
}
