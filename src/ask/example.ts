import type { CitedSource } from './api'

/**
 * The example conversation shown while Ask Fabrifind isn't connected to its AI
 * service. Every answer was written in advance from data/materials.json and the
 * sources it already cites (checked 2026-11-03); nothing here comes from a model.
 * Each follows one design brief across four turns to show how context carries over.
 */

export type ExampleTurn = { question: string; answer: string; sources: CitedSource[] }
export type Example = { id: string; title: string; turns: ExampleTurn[] }

const lib = (title: string, url: string): Omit<CitedSource, 'n'> => ({
  kind: 'library',
  title,
  publisher: 'Fabrifind Material Library',
  date: '2026-11-03',
  url,
})

const n = (list: Omit<CitedSource, 'n'>[]): CitedSource[] => list.map((s, i) => ({ ...s, n: i + 1 }))

const SHIRT: ExampleTurn[] = [
  {
    question: 'I’m designing a relaxed summer shirt.',
    answer: `A relaxed summer shirt wants a breathable fabric with enough body to hang away from the skin. Three fabrics in the Fabrifind library list shirts as a good use:

- **Linen:** very high breathability, crisp drape, 100–170 gsm [Material Data] [1]
- **Hemp:** high breathability, structured drape, dry and crisp at first but softer with every wash [Material Data] [2]
- **Organic cotton:** high breathability, medium drape, soft and matte [Material Data] [3]

Do you want the shirt to feel crisp or soft? That narrows it down quickly.`,
    sources: n([
      lib('Linen · Properties', '/material/linen'),
      lib('Hemp · Properties', '/material/hemp'),
      lib('Organic cotton · Properties', '/material/organic-cotton'),
    ]),
  },
  {
    question: 'What about hemp?',
    answer: `Hemp works well for a relaxed summer shirt if you like a crisp, slightly dry hand that softens over time.

- **Suits the garment:** shirts are a listed use; avoid liquid, drapey silhouettes [Material Data] [1]
- **Weight:** hemp in the library runs 115–190 gsm; for a summer shirt, stay near the lighter end, such as Suvetah’s 140–145 gsm [Material Data] [2]
- **Water:** a review of 28 sources found hemp needs 38% less crop water than cotton [Research-Based] [3]. A German field trial found about six times cotton’s water productivity, but from one site in one dry year [Research-Based] [4]
- **Not automatically “sustainable”:** impact still depends on how it was grown and finished. Ask for organic certification if it’s claimed, OEKO-TEX 100, and where the yarn was grown [Material Data] [5]. In India, hemp can only be grown under state licence, and Uttarakhand is the clearest route [Reported] [6]
- **Trade-offs:** it creases easily and can shrink on the first wash, so pre-wash your sample [Material Data] [1]`,
    sources: n([
      lib('Hemp · Garments & techniques', '/material/hemp'),
      lib('Hemp · where to buy', '/material/hemp/sellers'),
      {
        kind: 'library',
        title: 'Hemp needs 38% less crop water and has a 60% lower water footprint than cotton (review of 28 sources)',
        publisher: 'Wise et al. 2023, Journal of Agrometeorology 25(3)',
        date: null,
        url: 'https://doaj.org/article/372adc0ccd404acb9ecbf8637ded87ef',
        status: 'Research-based',
      },
      {
        kind: 'curated',
        title: 'Hemp: an undemanding alternative to “thirsty” fibre plants like cotton',
        publisher: 'ATB Potsdam',
        date: '2026-07-28',
        url: 'https://www.atb-potsdam.de/en/news-and-press/news/news-details/hemp-an-undemanding-alternative-to-thirsty-fibre-plants-like-cotton',
      },
      lib('Hemp · Sustainability', '/material/hemp'),
      {
        kind: 'curated',
        title: 'Is Industrial Hemp Legal in India?',
        publisher: 'Hemp Foundation',
        date: '2026-06-12',
        url: 'https://hempfoundation.net/is-industrial-hemp-legal-in-india/',
      },
    ]),
  },
  {
    question: 'Would it work in a humid climate?',
    answer: `Probably, for a relaxed cut, but Fabrifind doesn’t have humidity-specific test data for hemp, so treat this as a starting point rather than a verdict.

- **What the library shows:** hemp’s breathability is rated high [Material Data] [1]
- **The cut helps:** hemp’s structured drape keeps a relaxed shirt standing away from the body instead of clinging when you sweat [Material Data] [1]
- **Moisture handling:** bast fibres such as hemp are often described as absorbent and quick-drying, but neither the Fabrifind library nor its curated research has a source for that yet [To Verify]
- **Test it yourself:** order a 0.5 m sample, wash it once (it can shrink), then wear-test it on a warm day and see how it feels damp [Material Data] [2]`,
    sources: n([lib('Hemp · Properties', '/material/hemp'), lib('Hemp · where to buy', '/material/hemp/sellers')]),
  },
  {
    question: 'Where can I buy it in small quantities?',
    answer: `Three sellers in the Fabrifind library stock hemp, and one lets you start with half a metre.

- **Suvetah (online):** pure hemp, 140–145 gsm, 58 in wide, ₹985/m, cut from 0.5 m (₹500) [Material Data] [1]
- **HP Singh (online):** 20s natural hemp, ₹990/m, from 1 m [Material Data] [2]
- **Echo Earth (Jodhpur, via IndiaMART):** 100% natural hemp, ₹700/m, minimum on request. At 180–190 gsm it may suit trousers better than a summer shirt [Material Data] [3]

Prices were last checked on 3 November 2026, so confirm with the seller before you order [To Verify].`,
    sources: n([
      { kind: 'library', title: 'Pure hemp SU-HF-203', publisher: 'Suvetah', date: '2026-11-03', url: 'https://suvetah.com/products/hemp-fabric' },
      { kind: 'library', title: '20s natural hemp', publisher: 'HP Singh', date: '2026-11-03', url: 'https://www.hpsingh.com/product/20s-natural-hemp-fabric-4613519' },
      {
        kind: 'library',
        title: '100% hemp, natural',
        publisher: 'Echo Earth · IndiaMART',
        date: '2026-11-03',
        url: 'https://www.indiamart.com/proddetail/hemp-fabric-2853189696462.html',
      },
    ]),
  },
]

const ERI: ExampleTurn[] = [
  {
    question: 'I’m making a festive kurta and want a silk that isn’t shiny. Any ideas?',
    answer: `Eri silk is worth a look: it’s the matte, textured silk in the Fabrifind library, rather than a glossy one.

- **The look:** matte, slubby, soft and warm to the touch. It’s spun like wool instead of reeled, which gives it that texture [Material Data] [1][3]
- **Suits the garment:** kurtas are a listed use, along with shawls, blouses and jackets. High-sheen looks are what to avoid [Material Data] [2]
- **Weight and drape:** 60–175 gsm with a soft, medium drape, so choose a lighter weight for a kurta that moves and a heavier one for more structure [Material Data] [1]
- **Festive finishing:** it takes natural dyeing and digital print well, and layers nicely [Material Data] [2]

The drape and hand-feel are still marked “to check” in the library, so feel a swatch before you commit [To Verify].`,
    sources: n([
      lib('Eri silk · Properties', '/material/eri-silk'),
      lib('Eri silk · Garments & techniques', '/material/eri-silk'),
      lib('Eri silk · Sustainability', '/material/eri-silk'),
    ]),
  },
  {
    question: 'Is it really cruelty-free?',
    answer: `It’s gentler than conventional silk, but “cruelty-free” overstates it, so it’s worth choosing your wording carefully.

- **How it’s made:** the moths leave the cocoon before processing, and the open cocoons are spun rather than reeled [Research-Based] [1]
- **The nuance:** eri pupae are a traditional food in Assam, which complicates a “cruelty-free” claim [To Verify] [2]
- **Safer wording:** the library also lists the names “Ahimsa silk” and “peace silk”, but describing what happens (“spun from cocoons the moths have left”) is more accurate than a blanket claim [Material Data] [3]
- **What to ask for:** Silk Mark for the silk itself, and the India Handloom Brand or Handloom Mark if it’s handwoven [Material Data] [4]
- **Environmental impact:** the library has no water, energy or dyeing data for eri yet, so I can’t say how it compares on footprint [To Verify]`,
    sources: n([
      {
        kind: 'library',
        title: 'Moths leave the cocoon before processing; cocoons are spun, not reeled',
        publisher: 'Google Arts & Culture / Dastkari Haat Samiti',
        date: '2026-11-03',
        url: 'https://artsandculture.google.com/story/lAXBV_ee-6uGKw',
        status: 'Verified',
      },
      {
        kind: 'curated',
        title: 'What is Eri silk?',
        publisher: 'Wandering Silk',
        date: '2024-08-13',
        url: 'https://www.wanderingsilk.org/post/what-is-eri-silk',
      },
      lib('Eri silk · overview', '/material/eri-silk'),
      lib('Eri silk · Sustainability', '/material/eri-silk'),
    ]),
  },
  {
    question: 'Where in India does it come from?',
    answer: `Eri silk comes from Northeast India, where the silkworms are fed on castor leaves.

- **Regions:** Assam, Manipur, Meghalaya and Nagaland [Material Data] [1]
- **Rough shares:** one source puts Assam at 38.3% of India’s eri, Manipur 29.8%, Meghalaya 22.6% and Nagaland 6.8%. That’s a single, self-published source, so treat the figures as indicative [To Verify] [2]
- **Scale:** the same source says eri is about 8% of India’s silk output and that hand-spinning limits volume [To Verify] [2]
- **What that means for you:** expect handwoven pieces to take longer than the 7–10 days quoted for mill cloth, and plan lead times around it [Material Data] [1]`,
    sources: n([
      lib('Eri silk · Price & availability', '/material/eri-silk'),
      {
        kind: 'curated',
        title: 'What is Eri silk?',
        publisher: 'Wandering Silk',
        date: '2024-08-13',
        url: 'https://www.wanderingsilk.org/post/what-is-eri-silk',
      },
    ]),
  },
  {
    question: 'Where can I buy a small amount to sample?',
    answer: `Suvetah is the easiest place to start small. There are handwoven options too, at higher prices.

- **Suvetah (online):** 100% eri, greige (undyed), 104 gsm, 44 in wide, ₹900/m, cut from 0.5 m (₹460) [Material Data] [1]
- **Guwahati sellers (via IndiaMART):** handloom pure eri, 36 in wide, around ₹1,799/m, minimum on request [Material Data] [2]
- **The Silk Chamber (online):** premium handwoven eri, listed at ₹3,500, sold as listed pieces [Material Data] [3]
- **Before you cut:** hand wash gently, don’t soak and dry in the shade. Natural dyes can bleed, and slubs are irregular, so wash-test your sample [Material Data] [4][5]

Prices were last checked on 3 November 2026, so confirm with the seller before you order [To Verify].`,
    sources: n([
      { kind: 'library', title: '100% eri SU-SK-102, greige', publisher: 'Suvetah', date: '2026-11-03', url: 'https://suvetah.com/products/eri-silk-fabric' },
      {
        kind: 'library',
        title: 'Handloom pure eri',
        publisher: 'Guwahati sellers · IndiaMART',
        date: '2026-11-03',
        url: 'https://dir.indiamart.com/guwahati/eri-silk-fabric.html',
      },
      {
        kind: 'library',
        title: 'Handwoven eri silk',
        publisher: 'The Silk Chamber',
        date: '2026-11-03',
        url: 'https://thesilkchamber.com/collections/fabrics/eri-silk',
      },
      lib('Eri silk · Properties', '/material/eri-silk'),
      lib('Eri silk · Working with it', '/material/eri-silk'),
    ]),
  },
]

export const EXAMPLES: Example[] = [
  { id: 'shirt', title: 'A summer shirt in hemp', turns: SHIRT },
  { id: 'eri', title: 'A festive kurta in eri silk', turns: ERI },
]

export const EXAMPLE_FREE_TEXT_REPLY =
  'This is the example conversation, so I can only answer the prepared questions for now. Once Ask Fabrifind is connected to its AI service, you can ask me anything about materials.'
