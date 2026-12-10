// Studio notes: what people made with a material and how it turned out.
// The seeded ones are EXAMPLES written from each material's own data
// (hand-feel, common issues, suitable garments) to show the layout. They are
// never presented as real people. Notes people add are kept in this browser.

export type Role = 'Student' | 'Designer' | 'Brand owner'
export type UseAgain = 'yes' | 'no' | 'unsure'

export type StudioNote = {
  id: string
  made: string
  role: Role
  text: string
  good: string[]
  issues: string[]
  useAgain: UseAgain
  example?: boolean
}

export const ROLES: Role[] = ['Student', 'Designer', 'Brand owner']

export const GOOD_TAGS = ['drape as expected', 'true to swatch', 'easy to sew', 'washed well', 'took dye well']
export const ISSUE_TAGS = [
  'seam slippage',
  'creases easily',
  'shrank',
  'frays',
  'pilling',
  'colour bleed',
  'not as described',
]

type Seed = Omit<StudioNote, 'id' | 'example'>

const SEEDS: Record<string, Seed[]> = {
  tencel: [
    {
      made: 'Bias-cut slip dress',
      role: 'Student',
      text: 'Fell the way I hoped, cool and smooth on the skin. The side seams slipped a little, so French seams next time.',
      good: ['drape as expected'],
      issues: ['seam slippage'],
      useAgain: 'yes',
    },
    {
      made: 'Wide trousers',
      role: 'Designer',
      text: 'Soft and fluid. One hard wash left a peach-skin surface, so gentle washes only from now on.',
      good: ['true to swatch'],
      issues: ['fibrillation'],
      useAgain: 'yes',
    },
    {
      made: 'Gathered blouse',
      role: 'Brand owner',
      text: 'Gathers sit softly. Ask the seller for the composition first: our first roll was a blend.',
      good: ['drape as expected'],
      issues: ['not as described'],
      useAgain: 'unsure',
    },
  ],
  hemp: [
    {
      made: 'Utility shirt',
      role: 'Student',
      text: 'Dry and crisp at first, much softer after a few washes. Pre-wash it, it shrank on the first one.',
      good: ['washed well'],
      issues: ['shrank'],
      useAgain: 'yes',
    },
    {
      made: 'Tote bag',
      role: 'Brand owner',
      text: 'Sturdy and holds its shape well. Creases show, which suits a bag more than a dress.',
      good: ['true to swatch'],
      issues: ['creases easily'],
      useAgain: 'yes',
    },
  ],
  linen: [
    {
      made: 'Summer shirt',
      role: 'Student',
      text: 'Cool and crisp with a nice slub. Creases within the hour, which is part of the look.',
      good: ['true to swatch'],
      issues: ['creases easily'],
      useAgain: 'yes',
    },
    {
      made: 'Pleated trousers',
      role: 'Designer',
      text: 'Pleats press beautifully when damp. The looser weave frayed at the edges, so finish seams early.',
      good: ['easy to sew'],
      issues: ['frays'],
      useAgain: 'yes',
    },
  ],
  'organic-cotton': [
    {
      made: 'Babywear basics',
      role: 'Brand owner',
      text: 'Soft and matte, easy on the skin. We now ask every mill for its GOTS scope certificate number.',
      good: ['easy to sew'],
      issues: [],
      useAgain: 'yes',
    },
    {
      made: 'Shirt dress',
      role: 'Student',
      text: 'Familiar and easy to work with. It shrank on the first wash, so pre-wash before cutting.',
      good: ['easy to sew'],
      issues: ['shrank'],
      useAgain: 'yes',
    },
  ],
  banana: [
    {
      made: 'Light layer',
      role: 'Student',
      text: 'Papery with a slight sheen, wirier than I expected. Hand washing kept it in good shape.',
      good: ['washed well'],
      issues: [],
      useAgain: 'unsure',
    },
    {
      made: 'Summer scarf',
      role: 'Designer',
      text: 'Lovely natural texture. A "banana crepe" listing turned out to be polyester, so check what you buy.',
      good: ['true to swatch'],
      issues: ['not as described'],
      useAgain: 'yes',
    },
  ],
  cupro: [
    {
      made: 'Jacket lining',
      role: 'Designer',
      text: 'Silky and cool, slides on easily. It slipped at the seams under strain, so stitch shorter.',
      good: ['drape as expected'],
      issues: ['seam slippage'],
      useAgain: 'yes',
    },
    {
      made: 'Slip dress',
      role: 'Student',
      text: 'Smooth and fluid. The cheaper "Bemberg" I tried first felt like viscose, so ask for the tag.',
      good: ['drape as expected'],
      issues: ['not as described'],
      useAgain: 'unsure',
    },
  ],
  'eri-silk': [
    {
      made: 'Shawl',
      role: 'Student',
      text: 'Matte, slubby and warm. The natural dye bled a little in the first wash.',
      good: ['took dye well'],
      issues: ['colour bleed'],
      useAgain: 'yes',
    },
    {
      made: 'Kurta',
      role: 'Brand owner',
      text: 'Soft with an irregular slub our customers liked. We changed "cruelty-free" in our copy after reading up.',
      good: ['true to swatch'],
      issues: [],
      useAgain: 'yes',
    },
  ],
  'handloom-cotton': [
    {
      made: 'Gathered kurta',
      role: 'Student',
      text: 'Airy and textured, softer after a wash. It shrank, so pre-wash before cutting.',
      good: ['washed well'],
      issues: ['shrank'],
      useAgain: 'yes',
    },
    {
      made: 'Block-printed dress',
      role: 'Designer',
      text: 'Took the print well. The weave is a little uneven, which we chose to keep visible.',
      good: ['took dye well'],
      issues: [],
      useAgain: 'yes',
    },
  ],
  modal: [
    {
      made: 'Loungewear set',
      role: 'Brand owner',
      text: 'Silky, soft and cool. The lower grade pilled quickly, so we stayed with the branded fibre.',
      good: ['drape as expected'],
      issues: ['pilling'],
      useAgain: 'yes',
    },
    {
      made: 'Printed dress',
      role: 'Student',
      text: 'Drapes and prints nicely. No structure at all, so not for anything fitted.',
      good: ['took dye well'],
      issues: [],
      useAgain: 'yes',
    },
  ],
  lotus: [
    {
      made: 'Material case study',
      role: 'Student',
      text: 'Not buyable by the metre, so I studied a finished scarf instead. Soft and slightly linen-like.',
      good: ['true to swatch'],
      issues: [],
      useAgain: 'unsure',
    },
    {
      made: 'Research for a stole',
      role: 'Designer',
      text: 'Beautiful, but too slow and rare for yardage. Better as a story than a sourcing option.',
      good: [],
      issues: [],
      useAgain: 'no',
    },
  ],
}

export const exampleNotes = (id: string): StudioNote[] =>
  (SEEDS[id] ?? []).map((n, i) => ({ ...n, id: `example-${id}-${i}`, example: true }))

const key = (id: string) => `mf-notes-${id}`

export function readNotes(id: string): StudioNote[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(key(id)) || '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

export function writeNotes(id: string, notes: StudioNote[]) {
  try {
    window.localStorage.setItem(key(id), JSON.stringify(notes))
  } catch {
    /* storage unavailable: the note shows until the page is left */
  }
}
