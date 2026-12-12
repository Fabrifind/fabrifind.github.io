// The seven garments on the try-on rail, in rail order. They are real white garment
// photos (public/tryon/, made by scripts/tryon/prepare.py) worn on a dress form;
// how each one sits on the form lives in public/tryon/tryon.json.
//
// Each garment says: its name, its kind (a dress is worn alone; a top and the
// skirt can be worn together), tags for the fit note, and the words that name it
// in a material's "garments" list (compare/pick.ts reads these too).

import type { ModelId } from './manifest'

/* ───────────────────────── types ───────────────────────── */

export type GarmentTag = 'fluid' | 'structured' | 'tailored' | 'everyday' | 'fitted' | 'yardage' | 'glossy'
export type GarmentKind = 'dress' | 'top' | 'skirt'

export type GarmentDef = {
  id: string
  name: string
  model: ModelId
  covers: 'top' | 'bottom' | 'both'
  /** how it combines with others on the form, and its group on the rail */
  kind: GarmentKind
  /** where it ends, in words */
  length: string
  tags: GarmentTag[]
  /** words that name it in a material's "garments" list (lower case) */
  match: string[]
  /** list items with these words are about another garment ("slip dresses" isn't an A-line dress) */
  unless?: string[]
}

/* ───────────────────────── womenswear ───────────────────────── */

const W: GarmentDef[] = [
  {
    id: 'a-line-dress',
    name: 'A-line dress',
    model: 'woman',
    covers: 'both',
    kind: 'dress',
    length: 'above the knee',
    tags: ['everyday', 'structured'],
    match: ['a-line', 'dress'],
    unless: ['slip', 'maxi'],
  },
  {
    id: 'flowy-maxi-dress',
    name: 'Flowy maxi dress',
    model: 'woman',
    covers: 'both',
    kind: 'dress',
    length: 'ankle',
    tags: ['fluid', 'yardage'],
    match: ['maxi', 'dress', 'saree'],
    unless: ['slip'],
  },
  {
    id: 'slip-dress',
    name: 'Slip dress',
    model: 'woman',
    covers: 'both',
    kind: 'dress',
    length: 'above the knee',
    tags: ['fluid', 'glossy', 'fitted'],
    match: ['slip dress', 'slip'],
  },
  {
    id: 'top-1',
    name: 'Ruched cami top',
    model: 'woman',
    covers: 'top',
    kind: 'top',
    length: 'hip',
    tags: ['fitted', 'everyday'],
    match: ['cami', 'tank', 'top', 'basics', 'loungewear'],
    unless: ['crop', 'corset'],
  },
  {
    id: 'top-2',
    name: 'Bandeau top',
    model: 'woman',
    covers: 'top',
    kind: 'top',
    length: 'cropped',
    tags: ['fitted', 'everyday'],
    match: ['bandeau', 'crop', 'top', 'basics', 'innerwear'],
    unless: ['tank', 'corset'],
  },
  {
    id: 'top-3',
    name: 'Corset top',
    model: 'woman',
    covers: 'top',
    kind: 'top',
    length: 'waist',
    tags: ['structured', 'fitted', 'tailored'],
    match: ['corset', 'bustier', 'top'],
    unless: ['tank', 'crop'],
  },
  {
    id: 'midi-skirt',
    name: 'Midi skirt',
    model: 'woman',
    covers: 'bottom',
    kind: 'skirt',
    length: 'mid-calf',
    tags: ['fluid', 'everyday'],
    match: ['skirt', 'midi'],
  },
]

// Menswear has no garments until its model exists.
export const GARMENTS: GarmentDef[] = W

/* ───────────────────────── outfits ───────────────────────── */

// A look's `garment` is one garment id, or a top and the skirt joined with "+"
// ("top-1+midi-skirt"), or "" for the bare form. Saved looks and links keep working
// because it is still one string.

/** Looks saved before the dress form keep opening on the nearest garment. */
const OLD_IDS: Record<string, string> = {
  'aline-dress': 'a-line-dress',
  'maxi-dress': 'flowy-maxi-dress',
  'tank-skirt': 'top-1+midi-skirt',
  'crop-top': 'top-2',
  'pleated-skirt': 'midi-skirt',
}

const single = (id: string) => GARMENTS.find((g) => g.id === id)

/** The garment ids in an outfit string, skirt first (it is drawn under the top). */
export function outfitParts(outfit: string | null | undefined): string[] {
  if (!outfit) return []
  const ids = outfit
    .split('+')
    .flatMap((p) => (OLD_IDS[p] ?? p).split('+'))
    .filter((id) => single(id)?.kind)
  const dress = ids.find((id) => single(id)?.kind === 'dress')
  if (dress) return [dress]
  const skirt = ids.find((id) => single(id)?.kind === 'skirt')
  const top = ids.find((id) => single(id)?.kind === 'top')
  return [skirt, top].filter((x): x is string => !!x)
}

export const outfitId = (parts: string[]) => outfitParts(parts.join('+')).join('+')

/** Wearing `id` with `current`: a dress replaces everything; a top or skirt replaces a dress and its own kind. */
export function withGarment(current: string[], id: string): string[] {
  const kind = single(id)?.kind
  if (!kind) return current
  if (kind === 'dress') return [id]
  return outfitParts([...current.filter((c) => single(c)?.kind !== kind && single(c)?.kind !== 'dress'), id].join('+'))
}

export const garmentsFor = (model: ModelId) => GARMENTS.filter((g) => g.model === model)

/**
 * One garment, or an outfit read as one garment ("Ruched cami top + midi skirt",
 * keeping only the tags both share) so captions and the fit note still read.
 */
export function garmentById(id: string | null | undefined): GarmentDef | undefined {
  if (!id) return undefined
  const direct = single(id)
  if (direct) return direct
  const parts = outfitParts(id).map((p) => single(p)!)
  if (!parts.length) return undefined
  if (parts.length === 1) return parts[0]
  return {
    id: parts.map((p) => p.id).join('+'),
    name: `${parts[1].name} + ${parts[0].name.toLowerCase()}`,
    model: 'woman',
    covers: 'both',
    kind: parts[1].kind,
    length: parts[0].length,
    tags: parts[0].tags.filter((t) => parts[1].tags.includes(t)),
    match: [...parts[0].match, ...parts[1].match],
    unless: [],
  }
}
