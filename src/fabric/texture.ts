// Placeholder cloth, drawn in SVG until real photos arrive. Each material gets
// a plain weave in its own colour, then slubs, fibre fuzz, a little crumple
// lit from the top-left, and (for the shiny ones) a soft sheen band.
//
// The fabric tints are image content, like a photo would be: they are the one
// place colours outside the site palette appear.

import { assetUrl } from '../assetUrl'
import { token } from '../styles/token'

type Weave = {
  /** base colour of the cloth */
  tint: string
  /** thread width in px (one float of the plain weave) */
  thread: number
  /** 0–1: thick-and-thin streaks along the weft */
  slub: number
  /** 0–1: glossy band across the cloth */
  sheen: number
  /** 0–1: wobble in the threads, like a hand loom */
  uneven: number
  /** 0–1: surface hairiness */
  fuzz: number
  /** 0–1: how much each thread is shaded round (dry, crisp yarns read stronger) */
  relief: number
  /** px of open space between threads (airy weaves) */
  gap?: number
  seed: number
}

const WEAVES: Record<string, Weave> = {
  tencel: {
    tint: '#EEE7D8',
    thread: 2,
    slub: 0.05,
    sheen: 0.55,
    uneven: 0.08,
    fuzz: 0.12,
    relief: 0.35,
    seed: 3,
  },
  hemp: {
    tint: '#D7C8AB',
    thread: 3.4,
    slub: 0.75,
    sheen: 0,
    uneven: 0.45,
    fuzz: 0.5,
    relief: 0.85,
    seed: 7,
  },
  linen: {
    tint: '#D2C4A4',
    thread: 3,
    slub: 0.95,
    sheen: 0.08,
    uneven: 0.35,
    fuzz: 0.35,
    relief: 0.7,
    seed: 11,
  },
  'organic-cotton': {
    tint: '#F2ECE0',
    thread: 2.4,
    slub: 0.1,
    sheen: 0,
    uneven: 0.12,
    fuzz: 0.45,
    relief: 0.45,
    seed: 5,
  },
  banana: {
    tint: '#DCC598',
    thread: 3.2,
    slub: 0.5,
    sheen: 0.32,
    uneven: 0.3,
    fuzz: 0.15,
    relief: 0.8,
    seed: 13,
  },
  cupro: {
    tint: '#EDCDC7',
    thread: 1.8,
    slub: 0,
    sheen: 0.8,
    uneven: 0.04,
    fuzz: 0.05,
    relief: 0.25,
    seed: 17,
  },
  'eri-silk': {
    tint: '#ECDFC5',
    thread: 3,
    slub: 0.85,
    sheen: 0.04,
    uneven: 0.45,
    fuzz: 0.6,
    relief: 0.55,
    seed: 19,
  },
  'handloom-cotton': {
    tint: '#F0E9DA',
    thread: 3.6,
    slub: 0.4,
    sheen: 0,
    uneven: 0.85,
    fuzz: 0.4,
    relief: 0.6,
    gap: 0.9,
    seed: 23,
  },
  modal: {
    tint: '#D9D2C8',
    thread: 1.8,
    slub: 0,
    sheen: 0.35,
    uneven: 0.04,
    fuzz: 0.08,
    relief: 0.3,
    seed: 29,
  },
  lotus: {
    tint: '#D3CBBB',
    thread: 3,
    slub: 0.6,
    sheen: 0.05,
    uneven: 0.4,
    fuzz: 0.35,
    relief: 0.65,
    seed: 31,
  },
}

const FALLBACK: Weave = {
  tint: '#E8E0D0',
  thread: 2.6,
  slub: 0.3,
  sheen: 0.1,
  uneven: 0.2,
  fuzz: 0.3,
  relief: 0.5,
  seed: 1,
}

// Highlights and shadows use the palette's paper and ink, so the cloth sits warm on the page.
// (read from tokens.css each time a cloth is drawn)
const paper = () => token('--paper', '#FFFDF9')
const ink = () => token('--ink', '#4A2A33')

// 5:4 like the card's sample window; small enough that threads stay visible when shown ~300px wide
const BASE_W = 320
const BASE_H = 256

function hex(c: string) {
  const n = parseInt(c.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
function mix(a: string, b: string, t: number) {
  const A = hex(a)
  const B = hex(b)
  return `#${A.map((v, i) =>
    Math.round(v + (B[i] - v) * t)
      .toString(16)
      .padStart(2, '0'),
  ).join('')}`
}
const f = (n: number) => +n.toFixed(3)

/** The weave settings behind a material's cloth (tint, sheen…). */
export const weaveOf = (id: string): Readonly<Weave> => WEAVES[id] ?? FALLBACK

/**
 * `flat` leaves out the light: no crumple, sheen band or vignette. Used where
 * the cloth is shaded by something else, e.g. a garment on the try-on model.
 */
export function fabricSvg(id: string, { flat = false, scale = 1 } = {}) {
  const w = WEAVES[id] ?? FALLBACK
  const PAPER = paper()
  const INK = ink()
  // a larger piece of the same cloth (threads stay the same size)
  const W = BASE_W * scale
  const H = BASE_H * scale
  const s = w.thread
  const gap = w.gap ?? 0.25
  const r = f(s * 0.42)
  const lo = f(0.12 + 0.3 * w.relief) // shadow on each thread
  const hi = f(0.18 + 0.4 * w.relief) // light on each thread
  const under = mix(w.tint, INK, 0.12 + (w.gap ? 0.1 : 0))

  // One plain-weave repeat: weft floats top-left and bottom-right, warp floats in between.
  const weft = (x: number, y: number) =>
    `<rect x="${f(x - gap)}" y="${f(y + gap)}" width="${f(s + gap * 2)}" height="${f(s - gap * 2)}" rx="${r}" fill="url(#gh)"/>`
  const warp = (x: number, y: number) =>
    `<rect x="${f(x + gap)}" y="${f(y - gap)}" width="${f(s - gap * 2)}" height="${f(s + gap * 2)}" rx="${r}" fill="url(#gv)"/>`

  const slub = (seed: number, color: string, amount: number, freqY: number) =>
    amount <= 0
      ? ''
      : `<filter id="s${seed}" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="${f(0.01 + 0.012 * w.uneven)} ${freqY}" numOctaves="2" seed="${w.seed + seed}"/>
          <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${f(7 * amount)} 0 0 0 ${f(-3.9 * amount)}"/>
        </filter>
        <rect width="${W}" height="${H}" fill="${color}" filter="url(#s${seed})" opacity="${f(0.3 + 0.3 * amount)}"/>`

  // weft bars: whole picks a shade thicker or thinner, the quiet stripe you see in linen
  const bands =
    w.slub > 0.2
      ? `<filter id="bd" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.0015 0.11" numOctaves="2" seed="${w.seed + 6}"/>
          <feColorMatrix values="0 0 0 0 0.29  0 0 0 0 0.16  0 0 0 0 0.2  ${f(1.6 * w.slub)} 0 0 0 ${f(-0.75 * w.slub)}"/>
        </filter>
        <rect width="${W}" height="${H}" filter="url(#bd)" opacity="0.55"/>`
      : ''

  const sheen =
    w.sheen > 0
      ? `<linearGradient id="sh" x1="0" y1="0" x2="1" y2="0.75">
          <stop offset="0.12" stop-color="${PAPER}" stop-opacity="0"/>
          <stop offset="0.34" stop-color="${PAPER}" stop-opacity="${f(0.55 * w.sheen)}"/>
          <stop offset="0.44" stop-color="${PAPER}" stop-opacity="${f(0.12 * w.sheen)}"/>
          <stop offset="0.6" stop-color="${INK}" stop-opacity="${f(0.1 * w.sheen)}"/>
          <stop offset="0.74" stop-color="${PAPER}" stop-opacity="${f(0.35 * w.sheen)}"/>
          <stop offset="0.92" stop-color="${PAPER}" stop-opacity="0"/>
        </linearGradient>
        <rect width="${W}" height="${H}" fill="url(#sh)"/>`
      : ''

  // fold shadows take the cloth's own colour, deepened, so pale fabrics don't turn lilac
  const [sr, sg, sb] = hex(mix(w.tint, INK, 0.75)).map((v) => f(v / 255))

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="gh" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${PAPER}" stop-opacity="${hi}"/>
      <stop offset="0.45" stop-color="${w.tint}" stop-opacity="0"/>
      <stop offset="1" stop-color="${INK}" stop-opacity="${lo}"/>
    </linearGradient>
    <linearGradient id="gv" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${PAPER}" stop-opacity="${f(hi * 0.8)}"/>
      <stop offset="0.45" stop-color="${w.tint}" stop-opacity="0"/>
      <stop offset="1" stop-color="${INK}" stop-opacity="${f(lo * 1.15)}"/>
    </linearGradient>
    <pattern id="wv" width="${f(s * 2)}" height="${f(s * 2)}" patternUnits="userSpaceOnUse">
      <rect width="${f(s * 2)}" height="${f(s * 2)}" fill="${w.tint}"/>
      ${weft(0, 0)}${weft(s, s)}${warp(s, 0)}${warp(0, s)}
    </pattern>
    <filter id="wob" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.018 0.05" numOctaves="2" seed="${w.seed}"/>
      <feDisplacementMap in="SourceGraphic" scale="${f(1 + 7 * w.uneven)}" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <filter id="fz" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9 0.6" numOctaves="2" seed="${w.seed + 2}"/>
      <feColorMatrix values="0 0 0 0 0.29  0 0 0 0 0.16  0 0 0 0 0.2  ${f(1.4 * w.fuzz)} 0 0 0 ${f(-0.45 * w.fuzz)}"/>
    </filter>
    <filter id="crumple" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.009 0.014" numOctaves="3" seed="${w.seed + 4}" result="t"/>
      <feDiffuseLighting in="t" surfaceScale="${f(7 + 5 * (1 - w.sheen))}" lighting-color="${token('--white', '#FFFFFF')}" result="l">
        <feDistantLight azimuth="225" elevation="52"/>
      </feDiffuseLighting>
      <feColorMatrix in="l" result="shadow" values="0 0 0 0 ${sr}  0 0 0 0 ${sg}  0 0 0 0 ${sb}  -0.8 0 0 0 0.6"/>
      <feColorMatrix in="l" result="light" values="0 0 0 0 1  0 0 0 0 0.99  0 0 0 0 0.98  ${f(0.9 + w.sheen)} 0 0 0 ${f(-0.72 - 0.6 * w.sheen)}"/>
      <feMerge><feMergeNode in="shadow"/><feMergeNode in="light"/></feMerge>
    </filter>
    <radialGradient id="vg" cx="0.38" cy="0.3" r="0.85">
      <stop offset="0.55" stop-color="${INK}" stop-opacity="0"/>
      <stop offset="1" stop-color="${INK}" stop-opacity="0.12"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="${under}"/>
  <rect width="${W}" height="${H}" fill="url(#wv)" filter="url(#wob)"/>
  ${bands}
  ${slub(40, PAPER, w.slub, 0.55)}
  ${slub(50, INK, w.slub * 0.12, 0.7)}
  <rect width="${W}" height="${H}" filter="url(#fz)"/>
  ${flat ? '' : `<rect width="${W}" height="${H}" filter="url(#crumple)"/>
  ${sheen}
  <rect width="${W}" height="${H}" fill="url(#vg)"/>`}
</svg>`
  return svg
}

const cache = new Map<string, string>()

/** Data URI for the generated cloth, made once per material. */
export function fabricDataUri(id: string) {
  let uri = cache.get(id)
  if (!uri) {
    uri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(fabricSvg(id).replace(/\s{2,}/g, ' '))}`
    cache.set(id, uri)
  }
  return uri
}

/** Where a real photo goes: public/materials/<id>_hero.jpg (matches the spreadsheet). */
export const heroPhotoUrl = (id: string) => assetUrl(`materials/${id}_hero.jpg`)
