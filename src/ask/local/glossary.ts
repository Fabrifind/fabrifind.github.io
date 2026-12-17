/**
 * Textile basics: short, general definitions shown with the "Textile Basics" label.
 * They explain words used across the library; they make no claim about any one
 * fabric, seller, price or certificate.
 */
export type Term = { id: string; term: string; words: string[]; text: string; related?: string[] }

export const GLOSSARY: Term[] = [
  {
    id: 'gsm',
    term: 'GSM',
    words: ['gsm', 'grams per square metre', 'grams per square meter', 'fabric weight'],
    text: 'GSM means grams per square metre: how much one square metre of the fabric weighs. A lower number is lighter and usually thinner. Roughly, under 100 gsm feels light (linings, airy shirts), 100–170 gsm is a mid weight for shirts and dresses, and above about 180 gsm starts to suit trousers and jackets.',
    related: ['drape', 'hand-feel'],
  },
  {
    id: 'drape',
    term: 'Drape',
    words: ['drape', 'draping', 'drapey'],
    text: 'Drape is how a fabric hangs and moves. A fluid drape falls close to the body and swings; a crisp or structured drape stands away and holds a shape. Weight, fibre and weave all change it, so hang a swatch before you choose.',
    related: ['gsm', 'bias'],
  },
  {
    id: 'hand-feel',
    term: 'Hand-feel',
    words: ['hand feel', 'hand-feel', 'handfeel', 'handle', 'the hand of'],
    text: 'Hand-feel (or “hand”) is how a fabric feels when you touch it: soft or crisp, smooth or slubby, cool or warm, dry or silky.',
    related: ['drape', 'slub'],
  },
  {
    id: 'bias',
    term: 'Bias',
    words: ['bias', 'bias cut', 'on the bias', 'cut on the bias'],
    text: 'The bias runs diagonally, at 45° to the straight grain. Fabric cut on the bias stretches and drapes more, which is why slip dresses are often bias cut. It also uses more fabric and its edges can ripple, so stay-stitch them.',
    related: ['grain', 'drape'],
  },
  {
    id: 'grain',
    term: 'Grain',
    words: ['grain', 'straight grain', 'grainline', 'grain line', 'cross grain'],
    text: 'The grain is the direction of the threads. The straight grain runs along the warp, parallel to the selvedge, and is the most stable; the cross grain runs along the weft. Pattern pieces show a grainline so you can line them up with it.',
    related: ['warp-weft', 'selvedge', 'bias'],
  },
  {
    id: 'warp-weft',
    term: 'Warp and weft',
    words: ['warp', 'weft', 'warp and weft', 'warp & weft'],
    text: 'In a woven fabric the warp threads run along the length, held tight on the loom, and the weft threads go across, over and under them. The warp is usually stronger and stretches less.',
    related: ['grain', 'selvedge'],
  },
  {
    id: 'selvedge',
    term: 'Selvedge',
    words: ['selvedge', 'selvage'],
    text: 'The selvedge is the firm, finished edge along each side of a woven fabric, where the weft turns back. It doesn’t fray, and it marks the straight grain.',
    related: ['grain', 'warp-weft'],
  },
  {
    id: 'moq',
    term: 'MOQ',
    words: ['moq', 'minimum order quantity', 'minimum order'],
    text: 'MOQ means minimum order quantity: the smallest amount a seller or mill will sell or make, often in metres. Retail shops may cut 0.5–1 m; mills often start at hundreds of metres.',
    related: ['smallest-cut', 'lead-time'],
  },
  {
    id: 'smallest-cut',
    term: 'Smallest cut',
    words: ['smallest cut', 'minimum cut', 'cut length', 'sample cut'],
    text: 'The smallest cut is the least length a shop will cut from the roll for you, such as 0.5 m. It’s what Fabrifind shows on each seller listing when the seller publishes it.',
    related: ['moq', 'swatch'],
  },
  {
    id: 'swatch',
    term: 'Swatch',
    words: ['swatch', 'swatches'],
    text: 'A swatch is a small piece of fabric for checking colour, feel and drape before you buy. Wash-test one and pin it in your project to compare.',
    related: ['smallest-cut'],
  },
  {
    id: 'gots',
    term: 'GOTS',
    words: ['gots', 'global organic textile standard'],
    text: 'GOTS (Global Organic Textile Standard) certifies organic fibre and checks processing through the supply chain, including chemicals and working conditions. Ask the seller for a scope or transaction certificate and check it on the GOTS public database.',
    related: ['oeko-tex', 'scope-certificate'],
  },
  {
    id: 'oeko-tex',
    term: 'OEKO-TEX Standard 100',
    words: ['oeko-tex', 'oekotex', 'oeko tex', 'oeko'],
    text: 'OEKO-TEX Standard 100 tests the finished fabric for harmful substances. It says nothing on its own about how the fibre was grown, so it isn’t an organic or sustainability label.',
    related: ['gots'],
  },
  {
    id: 'scope-certificate',
    term: 'Scope certificate',
    words: ['scope certificate', 'transaction certificate'],
    text: 'A scope certificate shows which products and processes a company is certified for (for example under GOTS); a transaction certificate covers one specific shipment. Asking for the number lets you check it yourself.',
    related: ['gots'],
  },
  {
    id: 'greige',
    term: 'Greige',
    words: ['greige', 'grey goods', 'gray goods', 'loomstate'],
    text: 'Greige (say “gray”) is fabric straight off the loom, not yet bleached, dyed or finished. It’s often cheaper and good for your own dyeing, but it may shrink and feel different after washing.',
    related: ['natural-dye'],
  },
  {
    id: 'handloom',
    term: 'Handloom',
    words: ['handloom', 'hand loom', 'handwoven', 'hand woven', 'hand-woven'],
    text: 'Handloom fabric is woven on a loom worked by hand rather than a power loom. Small irregularities are normal, and it usually takes longer to make.',
    related: ['khadi', 'handloom-mark'],
  },
  {
    id: 'khadi',
    term: 'Khadi',
    words: ['khadi', 'khaddar'],
    text: 'Khadi is cloth both hand-spun and hand-woven, usually cotton, though silk and wool khadi exist. The library lists it under handloom cotton.',
    related: ['handloom'],
  },
  {
    id: 'handloom-mark',
    term: 'Handloom Mark',
    words: ['handloom mark', 'india handloom brand', 'india handloom'],
    text: 'The Handloom Mark and the India Handloom Brand are Indian government labels that a fabric was woven on a handloom; the India Handloom Brand also sets quality standards.',
    related: ['handloom', 'silk-mark'],
  },
  {
    id: 'silk-mark',
    term: 'Silk Mark',
    words: ['silk mark', 'silkmark'],
    text: 'Silk Mark is a label from the Silk Mark Organisation of India that a product is pure natural silk.',
    related: ['handloom-mark'],
  },
  {
    id: 'slub',
    term: 'Slub',
    words: ['slub', 'slubs', 'slubby'],
    text: 'Slubs are small thick places in a yarn. They give hand-spun and some linen and silk fabrics their textured, uneven look.',
    related: ['hand-feel'],
  },
  {
    id: 'plain-weave',
    term: 'Plain weave',
    words: ['plain weave', 'poplin', 'calico', 'muslin weave'],
    text: 'Plain weave is the simplest weave: each weft thread goes over one warp thread and under the next. It’s firm and matte; poplin, mulmul and most khadi are plain weaves.',
    related: ['twill', 'satin-weave'],
  },
  {
    id: 'twill',
    term: 'Twill',
    words: ['twill', 'twill weave', 'drill'],
    text: 'Twill is a weave that makes diagonal lines on the surface, as in denim. It drapes a little better and hides creases more than a plain weave of the same weight.',
    related: ['plain-weave', 'satin-weave'],
  },
  {
    id: 'satin-weave',
    term: 'Satin weave',
    words: ['satin weave', 'sateen'],
    text: 'Satin is a weave, not a fibre: long floating threads give a smooth, shiny face. It can be made from silk, modal, cupro or polyester, so check the fibre.',
    related: ['twill', 'plain-weave'],
  },
  {
    id: 'woven-knit',
    term: 'Woven and knit',
    words: ['knit', 'knitted', 'jersey', 'woven vs knit', 'knit vs woven'],
    text: 'Woven fabrics interlace two sets of threads at right angles and stretch little; knits are made of interlocking loops and stretch, like T-shirt jersey. The library mostly lists woven fabrics.',
    related: ['warp-weft'],
  },
  {
    id: 'regenerated',
    term: 'Regenerated cellulose',
    words: ['regenerated', 'regenerated cellulose', 'semi-synthetic', 'semi synthetic', 'man-made cellulosic', 'mmcf'],
    text: 'Regenerated cellulose fibres are made by dissolving plant pulp (wood or cotton linter) and spinning it back into fibre. Lyocell, modal, cupro and viscose are all in this family; how the solvent is handled makes a big difference to impact.',
    related: ['bast'],
  },
  {
    id: 'bast',
    term: 'Bast fibre',
    words: ['bast', 'bast fibre', 'bast fiber', 'retting', 'retted'],
    text: 'Bast fibres come from the stem of a plant, such as linen (flax) and hemp. Retting is the step where the stems are soaked or left in the field so the fibres loosen from the stalk.',
    related: ['regenerated'],
  },
  {
    id: 'count',
    term: 'Yarn count (lea)',
    words: ['yarn count', 'count', 'lea', '60 lea', '20s', '60s'],
    text: 'Yarn count says how fine a yarn is. For cotton, a higher number (60s) is a finer yarn than a lower one (20s); linen uses “lea” the same way, so 60 lea is a fine linen yarn.',
    related: ['gsm'],
  },
  {
    id: 'thread-count',
    term: 'Thread count',
    words: ['thread count', 'tc'],
    text: 'Thread count is how many threads (warp plus weft) fit in one square inch. It’s used mostly for bedding; for clothing, GSM and yarn count tell you more.',
    related: ['gsm', 'count'],
  },
  {
    id: 'pilling',
    term: 'Pilling',
    words: ['pilling', 'pills', 'bobbling'],
    text: 'Pilling is when short fibres work loose and form small balls on the surface where the fabric rubs. Longer, well-twisted fibres pill less.',
    related: ['fibrillation'],
  },
  {
    id: 'fibrillation',
    term: 'Fibrillation',
    words: ['fibrillation', 'peach skin', 'peach-skin'],
    text: 'Fibrillation is when tiny fibrils split off a fibre’s surface, giving a soft, slightly fuzzy “peach-skin” look. Lyocell can do this if washed hard; gentle washing slows it.',
    related: ['pilling'],
  },
  {
    id: 'shrinkage',
    term: 'Shrinkage and pre-washing',
    words: ['shrinkage', 'pre-wash', 'prewash', 'pre wash', 'preshrink', 'pre-shrink', 'pre-shrunk', 'sanforised', 'sanforized'],
    text: 'Many natural fabrics shrink a little on the first wash. Pre-washing a sample, and the fabric before you cut, tells you how much. “Sanforised” fabric has been pre-shrunk at the mill.',
    related: ['colourfastness'],
  },
  {
    id: 'colourfastness',
    term: 'Colourfastness',
    words: ['colourfast', 'colorfast', 'colourfastness', 'colorfastness', 'colour bleed', 'color bleed', 'bleeding'],
    text: 'Colourfastness is how well a dye stays put through washing, light and rubbing. Natural dyes often bleed more at first, so wash a sample with a white cloth.',
    related: ['natural-dye', 'shrinkage'],
  },
  {
    id: 'natural-dye',
    term: 'Natural dye and mordant',
    words: ['natural dye', 'natural dyes', 'mordant', 'mordants', 'madder', 'indigo'],
    text: 'Natural dyes come from plants, insects or minerals, such as indigo and madder. A mordant (often alum) is used first so the dye bonds to the fibre; plant fibres usually need more mordant than silk.',
    related: ['colourfastness', 'greige'],
  },
  {
    id: 'seam-slippage',
    term: 'Seam slippage',
    words: ['seam slippage', 'slippage'],
    text: 'Seam slippage is when threads pull away from a seam under strain, leaving a gap, common in smooth, slippery fabrics. Wider seam allowances, a slightly shorter stitch and enclosed seams help.',
    related: ['bias'],
  },
  {
    id: 'lead-time',
    term: 'Lead time',
    words: ['lead time', 'leadtime', 'turnaround'],
    text: 'Lead time is how long it takes from placing an order to it being ready to ship. Handwoven and made-to-order fabric usually takes longer than stock from a roll.',
    related: ['moq'],
  },
  {
    id: 'jacquard',
    term: 'Dobby and jacquard',
    words: ['dobby', 'jacquard', 'brocade'],
    text: 'Dobby and jacquard are looms (and the fabrics they make) that weave a pattern into the cloth itself: dobby for small geometric figures, jacquard for large, complex designs such as brocade.',
    related: ['plain-weave'],
  },
  {
    id: 'block-print',
    term: 'Block print',
    words: ['block print', 'block printing', 'block-printed', 'hand block'],
    text: 'Block printing presses dye onto fabric with carved wooden blocks, by hand. Small shifts between repeats are part of the look.',
    related: ['natural-dye'],
  },
  {
    id: 'ikat',
    term: 'Ikat',
    words: ['ikat', 'patola', 'pochampally'],
    text: 'Ikat is resist-dyeing the yarns before weaving, so the pattern appears as they’re woven, with soft, feathered edges.',
    related: ['handloom'],
  },
  {
    id: 'fsc',
    term: 'FSC and PEFC',
    words: ['fsc', 'pefc'],
    text: 'FSC and PEFC certify that wood comes from responsibly managed forests. For lyocell and modal, they’re the labels to ask for about the wood pulp.',
    related: ['regenerated'],
  },
  {
    id: 'grs',
    term: 'GRS',
    words: ['grs', 'global recycled standard'],
    text: 'GRS (Global Recycled Standard) certifies recycled content and checks processing through the supply chain.',
    related: ['gots'],
  },
]

const norm = (s: string) => ` ${s.toLowerCase().replace(/[’']/g, "'").replace(/[^\p{L}\p{N}\s&-]/gu, ' ').replace(/\s+/g, ' ')} `

/** The term a question asks about, longest match first. */
export function findTerm(q: string): Term | null {
  const text = norm(q)
  let best: { t: Term; len: number } | null = null
  for (const t of GLOSSARY)
    for (const w of t.words)
      if (text.includes(` ${w} `) && (!best || w.length > best.len)) best = { t, len: w.length }
  return best?.t ?? null
}

export const termById = (id: string) => GLOSSARY.find((t) => t.id === id)
