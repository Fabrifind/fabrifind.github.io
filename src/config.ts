import rosebudSvg from './assets/rosebud.svg'
import { assetUrl } from './assetUrl'

// One place for the knobs you're likely to change while designing.

export type FabricSource = 'svg' | 'photo'
export type BlindStyle = 'straight' | 'mix' | 'roman' | 'festoon'
export type DrapeMode = 'twoEnded' | 'importance'

export const config = {
  /**
   * The opening blind and pull cord on the landing. Off: the welcome swatch tag
   * (src/welcome/) replaced it. The code is kept; set true (and render Blind,
   * IntroLabel and PullCord in App.tsx again) to bring it back.
   */
  introBlind: false,
  /** 'svg' uses the generated tile; 'photo' uses public/curtain/rosebud.jpg (copied next to the built page). */
  fabricSource: 'svg' as FabricSource,
  /**
   * 'straight' – a dead-straight hem, no scallops or wobble
   * 'roman'   – neat rounded pleats, near-straight hand-hemmed edge
   * 'festoon' – deep scalloped hem and soft vertical swags in the gathers
   * 'mix'     – Roman pleats with a gently scalloped hem and light swags
   */
  blindStyle: 'straight' as BlindStyle,
  /** ms the closed blind rests on first load before the cord is tugged (a click or key still skips) */
  introHold: 800,
  /** seconds the blind takes to rise into its gathered strip (the brief's original was 1.5) */
  riseDuration: 1.2,
  /** Number of fabric sections (= pleats in the gathered strip). */
  folds: 4,
  /** Height of the gathered strip, hem included (px). */
  gatheredHeight: 36,
  gatheredHeightMobile: 32,
  /** Height of the hem band at the bottom of the blind (px). */
  hem: 12,
  /** How far below the gathered strip the acorn rests once the blind is up (px): small, so it tucks into the strip. */
  cordRest: 4,
  /** Mobile: the cord fades away after the rise, so this is only where it heads while fading. */
  cordRestMobile: 4,
  /** Cord inset from the right edge, as a fraction of viewport width. */
  cordInset: 0.07,
  /** The six materials on the landing's "From the swatch library" board (one per family). */
  landingMaterials: ['tencel', 'linen', 'handloom-cotton', 'banana', 'eri-silk', 'lotus'],
  /**
   * The drape priority control.
   * 'twoEnded'   – flowy ←→ structured, the middle means "doesn't matter"
   * 'importance' – a plain 0–100 "how much it matters" slider that favours fluid drape
   */
  drapeMode: 'twoEnded' as DrapeMode,
  /** Print tile size in px (matches the SVG); stripes are 16px apart. */
  tile: { w: 180, h: 144, stripe: 16, budRows: [18, 54, 90, 126] },
}

/**
 * The landing blind's cloth: a photo in public/curtain/, scaled to cover the whole blind
 * and centred. w/h are the photo's pixel size (for the cover maths).
 */
export const curtainPhoto = { file: 'maroon-linen.jpg', w: 1800, h: 1200 }
export const curtainUrl = () => assetUrl(`curtain/${curtainPhoto.file}`)

export const fabricUrl = () =>
  config.fabricSource === 'photo' ? assetUrl('curtain/rosebud.jpg') : rosebudSvg
