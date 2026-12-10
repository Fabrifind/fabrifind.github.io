// EXAMPLE community content. Every person, post and reply here is fictional and
// only shows how the page works. Linked sources are real (the same ones used in
// data/materials.json); nothing here reports news about real companies.

import { assetUrl } from '../assetUrl'

export type Role = 'student' | 'designer' | 'brand' | 'faculty' | 'supplier'

export const ROLE_BADGE: Record<Role, string> = {
  student: 'Student',
  designer: 'Designer',
  brand: 'Brand owner',
  faculty: 'Faculty',
  supplier: 'Supplier',
}

export type CircleId = 'all' | 'materials' | 'sourcing' | 'student' | 'brand' | 'careers' | 'news'

export type Circle = { id: CircleId; name: string; note: string; colour: string }

/** Member counts are example numbers. `colour` is the card's left edge and the post's top edge. */
export const CIRCLES: Circle[] = [
  { id: 'all', name: 'All circles', note: 'everything', colour: 'var(--edge-blush)' },
  { id: 'materials', name: 'Materials', note: '2.1k members', colour: 'var(--cover-sage)' },
  { id: 'sourcing', name: 'Sourcing in India', note: '1.4k members', colour: 'var(--cover-rose)' },
  { id: 'student', name: 'Student corner', note: '3.2k members', colour: 'var(--circle-gold)' },
  { id: 'brand', name: 'Brand & production', note: '980 members', colour: 'var(--circle-blue)' },
  { id: 'careers', name: 'Careers', note: '1.1k members', colour: 'var(--circle-lilac)' },
  { id: 'news', name: 'Industry news', note: 'verified or sourced', colour: 'var(--cover-plum)' },
]

export const circleById = (id: string) => CIRCLES.find((c) => c.id === id)
export const isCircle = (v: unknown): v is CircleId => CIRCLES.some((c) => c.id === v)

export type PostType = 'story' | 'question' | 'tip' | 'news' | 'swatch' | 'looking'

export const POST_TYPES: { id: PostType; label: string }[] = [
  { id: 'story', label: 'Story' },
  { id: 'question', label: 'Question' },
  { id: 'tip', label: 'Tip' },
  { id: 'news', label: 'News' },
  { id: 'swatch', label: 'Swatch test' },
  { id: 'looking', label: 'Looking for…' },
]

export const typeLabel = (t: PostType) => POST_TYPES.find((p) => p.id === t)?.label ?? t

export type OpenTo = 'mentoring' | 'mentee' | 'collabs' | 'hiring' | 'freelance' | 'selling'

export const OPEN_LABEL: Record<OpenTo, string> = {
  mentoring: 'open to mentoring',
  mentee: 'open to mentoring (as mentee)',
  collabs: 'open to collabs',
  hiring: 'open to hiring',
  freelance: 'open to freelance',
  selling: 'open to selling to students',
}

export type Person = {
  id: string
  name: string
  role: Role
  /** what the card says before the city: "Weaver", "Faculty · textiles" */
  title: string
  city: string
  verified: boolean
  specialities: string[]
  open: OpenTo[]
  circles: CircleId[]
  bio: string
  tint: 'rose' | 'sage'
}

export const PEOPLE: Person[] = [
  {
    id: 'meher-s',
    name: 'Meher S.',
    role: 'student',
    title: 'Student',
    city: 'Delhi',
    verified: false,
    specialities: ['sourcing research', 'natural fibres'],
    open: ['mentee', 'collabs'],
    circles: ['student', 'sourcing', 'news'],
    bio: 'Third-year fashion student. Collecting notes on where to buy small cuts of natural fabrics in North India.',
    tint: 'rose',
  },
  {
    id: 'sahil-d',
    name: 'Sahil D.',
    role: 'designer',
    title: 'Designer',
    city: 'Mumbai',
    verified: true,
    specialities: ['menswear', 'hemp & linen'],
    open: ['collabs', 'freelance'],
    circles: ['materials', 'brand'],
    bio: 'Menswear designer working mostly in hemp and linen blends. Tests every fabric in the wash before cutting.',
    tint: 'sage',
  },
  {
    id: 'kavya-p',
    name: 'Kavya P.',
    role: 'brand',
    title: 'Brand owner',
    city: 'Jaipur',
    verified: true,
    specialities: ['kurtas', 'handloom'],
    open: ['hiring', 'mentoring'],
    circles: ['brand', 'sourcing', 'careers'],
    bio: 'Runs a small kurta label that works with a handloom cluster. Happy to talk sourcing and pricing with new brands.',
    tint: 'rose',
  },
  {
    id: 'lakshmi-v',
    name: 'Lakshmi V.',
    role: 'supplier',
    title: 'Weaver',
    city: 'Kutch',
    verified: true,
    specialities: ['khadi', 'small cuts'],
    open: ['selling', 'collabs'],
    circles: ['sourcing', 'materials'],
    bio: 'Weaver from a family workshop. Sells khadi in small cuts to students and short runs to designers.',
    tint: 'sage',
  },
  {
    id: 'asha-k',
    name: 'Asha K.',
    role: 'faculty',
    title: 'Faculty · textiles',
    city: 'Ahmedabad',
    verified: true,
    specialities: ['natural dyes', 'eri & handloom'],
    open: ['mentoring'],
    circles: ['materials', 'student'],
    bio: 'Teaches textiles and natural dyeing. Reviews final-collection fabric choices for students every term.',
    tint: 'sage',
  },
  {
    id: 'rohan-m',
    name: 'Rohan M.',
    role: 'designer',
    title: 'Designer',
    city: 'Pune',
    verified: true,
    specialities: ['portfolio review', 'silk sewing'],
    open: ['mentoring', 'freelance'],
    circles: ['student', 'careers', 'materials'],
    bio: 'Womenswear designer and occasional visiting critic. Likes difficult fabrics and honest portfolios.',
    tint: 'sage',
  },
  {
    id: 'nisha-t',
    name: 'Nisha T.',
    role: 'student',
    title: 'Student',
    city: 'Guwahati',
    verified: false,
    specialities: ['eri silk', 'draping'],
    open: ['mentee'],
    circles: ['student'],
    bio: 'Final-year student building a collection around eri silk from Assam.',
    tint: 'rose',
  },
  {
    id: 'imran-q',
    name: 'Imran Q.',
    role: 'supplier',
    title: 'Fabric supplier',
    city: 'Surat',
    verified: true,
    specialities: ['Tencel & modal', 'sampling'],
    open: ['mentoring', 'selling'],
    circles: ['sourcing', 'brand'],
    bio: 'Supplies regenerated fabrics to small labels. Explains MOQs, lead times and what to ask a mill.',
    tint: 'rose',
  },
]

export const personById = (id: string) => PEOPLE.find((p) => p.id === id)

export type MentorTopic = 'sourcing' | 'portfolio' | 'sewing' | 'brand' | 'careers'
export type Format = 'video' | 'chat' | 'written'

export const TOPICS: { id: MentorTopic; label: string }[] = [
  { id: 'sourcing', label: 'sourcing' },
  { id: 'portfolio', label: 'portfolio' },
  { id: 'sewing', label: 'sewing & fabrics' },
  { id: 'brand', label: 'starting a brand' },
  { id: 'careers', label: 'careers' },
]

export const FORMATS: { id: Format; label: string; long: string }[] = [
  { id: 'video', label: 'video call', long: 'video 30 min' },
  { id: 'chat', label: 'chat', long: 'chat' },
  { id: 'written', label: 'written review', long: 'written review' },
]

export type Mentor = {
  personId: string
  topics: MentorTopic[]
  tags: string[]
  formats: Format[]
  languages: string[]
  next: string
}

/** Mentors are people with a verified professional role who are open to mentoring. Sessions are free. */
export const MENTORS: Mentor[] = [
  {
    personId: 'asha-k',
    topics: ['sewing', 'portfolio'],
    tags: ['natural dyes', 'eri & handloom', 'final collections'],
    formats: ['video', 'written'],
    languages: ['English', 'Hindi', 'Gujarati'],
    next: 'Tue · 4–6 pm',
  },
  {
    personId: 'kavya-p',
    topics: ['sourcing', 'brand'],
    tags: ['sourcing for small brands', 'handloom clusters', 'pricing'],
    formats: ['video', 'chat'],
    languages: ['English', 'Hindi'],
    next: 'Thu · 11 am',
  },
  {
    personId: 'rohan-m',
    topics: ['portfolio', 'careers', 'sewing'],
    tags: ['portfolio review', 'silk sewing', 'internships'],
    formats: ['written', 'video'],
    languages: ['English', 'Marathi', 'Hindi'],
    next: 'Wed · 6 pm',
  },
  {
    personId: 'imran-q',
    topics: ['sourcing', 'brand'],
    tags: ['MOQs & lead times', 'Tencel & modal', 'talking to mills'],
    formats: ['chat', 'video'],
    languages: ['English', 'Hindi', 'Gujarati'],
    next: 'Fri · 3 pm',
  },
].filter((m) => {
  const p = personById(m.personId)
  return p && p.verified && p.role !== 'student' && p.open.includes('mentoring')
}) as Mentor[]

/** One line for the "Mentors this week" card. */
export const MENTOR_NOTE: Record<string, string> = {
  'asha-k': 'natural dyes',
  'kavya-p': 'sourcing for small brands',
  'rohan-m': 'portfolio review',
}

export const LANGUAGES = [...new Set(MENTORS.flatMap((m) => m.languages))]

export type Source = { label: string; url: string }

export type Post = {
  id: string
  circle: Exclude<CircleId, 'all'>
  type: PostType
  authorId: string
  /** epoch ms */
  at: number
  title: string
  text: string
  image?: string
  imageAlt?: string
  materials: string[]
  source?: Source
  useful: number
}

export type Reply = {
  id: string
  postId: string
  parentId: string | null
  authorId: string
  at: number
  text: string
  useful: number
}

const HOUR = 3_600_000
const ago = (h: number) => Date.now() - h * HOUR

const HOGENT: Source = {
  label: 'HOGENT – Hemp4All: hemp textile fabrics for casual and workwear (explorative study)',
  url: 'https://hogent.be/sites/hogent/assets/File/Hemp4All%20An%20explorative%20study%20of%20the%20use%20of%20hemp%20textile%20fabrics%20for%20casual%20and%20workwear.pdf',
}
const ELP: Source = {
  label: 'ELP – New marking requirements for handlooms: key features and implications',
  url: 'https://elplaw.in/leadership/new-marking-requirements-for-handlooms-key-features-and-implications-for-stakeholders/',
}
const ATB: Source = {
  label: 'ATB Potsdam – hemp water productivity study (2020)',
  url: 'https://www.atb-potsdam.de/en/news-and-press/news/news-details/hemp-an-undemanding-alternative-to-thirsty-fibre-plants-like-cotton',
}

export const SEED_POSTS: Post[] = [
  {
    id: 'kurta-handloom-cluster',
    circle: 'brand',
    type: 'story',
    authorId: 'kavya-p',
    at: ago(2),
    title: 'We moved our whole kurta line to a handloom cluster. What changed in a year.',
    text: 'Lead times got longer, but returns dropped and customers asked about the weavers. Here is what I would tell any small brand thinking about it.\n\nPlan for at least six weeks per batch, not three. The cluster weaves to order and the monsoon slows drying.\n\nOrder a little extra. Handloom widths vary by a few centimetres, so our markers needed more room.\n\nTell the story on the label. We print the cluster and the weaving technique on a small card, and that card is the thing customers mention most.\n\nPrice it honestly. Our costs went up, and we raised prices once rather than squeezing the weavers.',
    materials: ['handloom-cotton'],
    useful: 214,
  },
  {
    id: 'eri-silk-puckering',
    circle: 'student',
    type: 'question',
    authorId: 'nisha-t',
    at: ago(5),
    title: 'Has anyone sewn eri silk on a home machine without puckering?',
    text: 'It is slubby and soft. Final collection is due in three weeks. I tried a universal needle and the seams gathered. Needle and thread suggestions welcome.',
    materials: ['eri-silk'],
    useful: 47,
  },
  {
    id: 'prewash-hemp',
    circle: 'materials',
    type: 'tip',
    authorId: 'sahil-d',
    at: ago(24),
    title: 'Pre-wash hemp before you cut. Every time.',
    text: 'Pure hemp can shrink around 5% lengthwise on the first wash. Blends with organic cotton creased and pilled less in the same study. Wash and dry a metre the way the finished garment will be cared for, measure it, then cut.',
    image: assetUrl('materials/hemp_hero.jpg'),
    imageAlt: 'Close-up of a woven hemp fabric',
    materials: ['hemp', 'organic-cotton'],
    source: HOGENT,
    useful: 132,
  },
  {
    id: 'handloom-marking',
    circle: 'news',
    type: 'news',
    authorId: 'meher-s',
    at: ago(30),
    title: 'A plain-language read on the new marking requirements for handlooms',
    text: 'Sharing a law firm’s analysis of the new marking requirements for handloom products. Worth a read if you buy, sell or label anything as handloom. I am still working through it myself, so corrections from people in the trade are very welcome.',
    materials: ['handloom-cotton'],
    source: ELP,
    useful: 88,
  },
  {
    id: 'small-cut-handloom',
    circle: 'sourcing',
    type: 'question',
    authorId: 'meher-s',
    at: ago(9),
    title: 'Where do you buy 2 m of handloom without a minimum order?',
    text: 'Every supplier I message wants 20 m or more. I only need a couple of metres for a toile and one final look. Any shops or weavers in or near Delhi who sell small cuts?',
    materials: ['handloom-cotton'],
    useful: 21,
  },
  {
    id: 'tencel-cupro-drape',
    circle: 'materials',
    type: 'swatch',
    authorId: 'rohan-m',
    at: ago(50),
    title: 'Tencel twill vs cupro on the same bias skirt',
    text: 'Same pattern, same cut, hung for a day. The cupro fell closer to the body and moved more; the Tencel twill held a softer A-line. Both pressed well at a medium setting. Photos of the hems next week.',
    materials: ['tencel', 'cupro'],
    useful: 64,
  },
  {
    id: 'pattern-intern-jaipur',
    circle: 'careers',
    type: 'looking',
    authorId: 'kavya-p',
    at: ago(72),
    title: 'Looking for a final-year student for a three-month pattern internship (Jaipur)',
    text: 'Paid, on site, starting in January. You would grade kurta patterns and help with sampling. Send a short portfolio, even if it is only a few pieces.',
    materials: [],
    useful: 39,
  },
  {
    id: 'hemp-water-context',
    circle: 'materials',
    type: 'tip',
    authorId: 'asha-k',
    at: ago(96),
    title: 'Quoting hemp’s water use? Give the context.',
    text: 'The line that hemp needs far less water than cotton often traces back to field trials like this one. It found a much higher water productivity for hemp, but in one dry year at one site in Germany. Quote it, and say where it came from.',
    materials: ['hemp'],
    source: ATB,
    useful: 57,
  },
]

export const SEED_REPLIES: Reply[] = [
  // thread 1: eri silk
  {
    id: 'r-eri-1',
    postId: 'eri-silk-puckering',
    parentId: null,
    authorId: 'rohan-m',
    at: ago(4),
    text: 'Switch to a fine microtex needle, lower the presser foot pressure and sew with a slightly longer stitch. Tissue paper under the seam helps on the first few.',
    useful: 31,
  },
  {
    id: 'r-eri-2',
    postId: 'eri-silk-puckering',
    parentId: 'r-eri-1',
    authorId: 'nisha-t',
    at: ago(3),
    text: 'Tissue paper worked! Seams are flat now. Thank you.',
    useful: 9,
  },
  {
    id: 'r-eri-3',
    postId: 'eri-silk-puckering',
    parentId: 'r-eri-2',
    authorId: 'rohan-m',
    at: ago(2.5),
    text: 'Great. Tear it away gently along the stitch line so you don’t pull the slubs.',
    useful: 4,
  },
  {
    id: 'r-eri-4',
    postId: 'eri-silk-puckering',
    parentId: null,
    authorId: 'asha-k',
    at: ago(2),
    text: 'Also pre-wash it gently. Naturally dyed eri can bleed, so test a scrap first.',
    useful: 18,
  },
  // thread 2: kurta line
  {
    id: 'r-kurta-1',
    postId: 'kurta-handloom-cluster',
    parentId: null,
    authorId: 'imran-q',
    at: ago(1.5),
    text: 'The point about widths is so true. Ask the cluster for the narrowest width in the batch before you lay your markers.',
    useful: 22,
  },
  {
    id: 'r-kurta-2',
    postId: 'kurta-handloom-cluster',
    parentId: 'r-kurta-1',
    authorId: 'kavya-p',
    at: ago(1.2),
    text: 'Yes, we now get a width note with every roll. It saved us a whole batch once.',
    useful: 11,
  },
  {
    id: 'r-kurta-3',
    postId: 'kurta-handloom-cluster',
    parentId: null,
    authorId: 'meher-s',
    at: ago(1),
    text: 'How did you find the cluster in the first place? Through a trade fair or someone you knew?',
    useful: 6,
  },
  {
    id: 'r-kurta-4',
    postId: 'kurta-handloom-cluster',
    parentId: 'r-kurta-3',
    authorId: 'kavya-p',
    at: ago(0.8),
    text: 'A weaver I met at a craft fair introduced us. Visiting in person made the biggest difference.',
    useful: 8,
  },
]

/** Questions where the asker marked an answer helpful (post id → reply id). */
export const SEED_HELPFUL: Record<string, string> = { 'eri-silk-puckering': 'r-eri-1' }
