// Simple line icons, drawn to sit with the serif type.
type P = { size?: number }

const base = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.3,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
}

export const CameraIcon = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <path d="M4 8.5h3l1.6-2.3h6.8L17 8.5h3a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1Z" />
    <circle cx="12" cy="13.3" r="3.4" />
    <path d="M18 11h.01" />
  </svg>
)

export const SearchIcon = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="m15.4 15.4 5.1 5.1" />
  </svg>
)

export const EnterIcon = ({ size = 20 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base} strokeWidth={1.6}>
    <path d="M19 5v7a2 2 0 0 1-2 2H6" />
    <path d="m10 10-4 4 4 4" />
  </svg>
)

export const EnvelopeIcon = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <rect x="3.5" y="6" width="17" height="12.5" rx="1.2" />
    <path d="m4 6.8 8 6.2 8-6.2" />
  </svg>
)

/** a ribbon bookmark; `filled` once saved */
export const BookmarkIcon = ({ size = 22, filled = false }: P & { filled?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base} fill={filled ? 'currentColor' : 'none'}>
    <path d="M7 3.8h10v16.4l-5-4-5 4Z" />
  </svg>
)

export const ToteIcon = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <path d="M5 8.5h14l-1.1 11.2a1 1 0 0 1-1 .9H7.1a1 1 0 0 1-1-.9Z" />
    <path d="M9 10.5V7a3 3 0 0 1 6 0v3.5" />
  </svg>
)

export const InfoIcon = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5.5M12 7.8h.01" />
  </svg>
)

/** two swatches, one pinked, for the Swatch Library */
export const SwatchesIcon = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <rect x="4" y="7" width="11" height="13" rx="0.8" />
    <path d="M8 4h11.2a.8.8 0 0 1 .8.8V16" strokeDasharray="2 1.6" />
  </svg>
)

export const HangerIcon = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <path d="M12 8.6V7.8a2 2 0 1 0-2-2" />
    <path d="M12 8.6 3.6 15.4a1 1 0 0 0 .6 1.8h15.6a1 1 0 0 0 .6-1.8Z" />
  </svg>
)

/** a sketchbook with a stitched spine, for My Projects */
export const ProjectsIcon = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <rect x="5" y="3.8" width="14" height="16.4" rx="1" />
    <path d="M8.2 4v16" strokeDasharray="1.8 1.6" />
    <path d="M11.5 9h4.5M11.5 12h3" />
  </svg>
)

export const ProfileIcon = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <circle cx="12" cy="12" r="10" />
    <circle cx="12" cy="10" r="3.2" />
    <path d="M6.2 18.6c1.3-2.3 3.4-3.5 5.8-3.5s4.5 1.2 5.8 3.5" />
  </svg>
)

export const CloseIcon = ({ size = 18 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
)

export const UploadIcon = ({ size = 18 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <path d="M12 16V5M7.5 9.5 12 5l4.5 4.5M5 19h14" />
  </svg>
)

export const LinkIcon = ({ size = 18 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
    <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
  </svg>
)

export const NeedleIcon = ({ size = 34 }: P) => (
  <svg width={size} height={size} viewBox="0 0 40 40" {...base} strokeWidth={1.1}>
    <path d="M8 32 31 9" />
    <ellipse cx="32.5" cy="7.5" rx="2.2" ry="1" transform="rotate(-45 32.5 7.5)" />
    <path d="M31 9c-6 2-14 1-17 6s4 8 9 6 4-9-2-10" strokeDasharray="2 2.4" />
  </svg>
)

/** two people side by side, for Community */
export const CommunityIcon = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <circle cx="9" cy="8.6" r="3" />
    <path d="M3.6 19c.7-3.1 2.8-4.9 5.4-4.9s4.7 1.8 5.4 4.9" />
    <circle cx="16.4" cy="9.4" r="2.5" />
    <path d="M15.6 14.3c.3-.1.5-.1.8-.1 2.2 0 3.9 1.5 4.5 4.2" />
  </svg>
)

/** a heart, for the Wishlist; `filled` once saved */
export const HeartIcon = ({ size = 22, filled = false }: P & { filled?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base} fill={filled ? 'currentColor' : 'none'}>
    <path d="M12 19.5s-7.5-4.4-7.5-9.7A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.5 2.2c0 5.3-7.5 9.7-7.5 9.7Z" />
  </svg>
)

/** four tiles, for My projects (a board of saved things) */
export const TilesIcon = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <rect x="4" y="4" width="7" height="7" rx="1.2" />
    <rect x="13" y="4" width="7" height="7" rx="1.2" />
    <rect x="4" y="13" width="7" height="7" rx="1.2" />
    <rect x="13" y="13" width="7" height="7" rx="1.2" />
  </svg>
)

/** a shopping bag with a handle, for the Sample bag */
export const BagIcon = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <path d="M5.5 8h13l-.9 11.6a1 1 0 0 1-1 .9H7.4a1 1 0 0 1-1-.9Z" />
    <path d="M9 10V7a3 3 0 0 1 6 0v3" />
  </svg>
)

export const MenuIcon = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base} strokeWidth={1.5}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </svg>
)

/** a page with lines, for "every fact shows its source" */
export const SourceIcon = ({ size = 16 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base} strokeWidth={1.5}>
    <path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10.5a.5.5 0 0 1-.5-.5V4a.5.5 0 0 1 .5-.5Z" />
    <path d="M14 3.5V8h4M9.5 12.5h5M9.5 16h5" />
  </svg>
)

export const CheckIcon = ({ size = 16 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base} strokeWidth={1.6}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
)

export const PinIcon = ({ size = 16 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base} strokeWidth={1.5}>
    <path d="M12 21s6.5-5.8 6.5-11.2a6.5 6.5 0 0 0-13 0C5.5 15.2 12 21 12 21Z" />
    <circle cx="12" cy="9.8" r="2.4" />
  </svg>
)

export const PersonIcon = ({ size = 18 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base} strokeWidth={1.6}>
    <circle cx="12" cy="8.5" r="3.6" />
    <path d="M5 20c1.2-3.6 3.8-5.4 7-5.4s5.8 1.8 7 5.4" />
  </svg>
)

export const FilterIcon = ({ size = 18 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base} strokeWidth={1.5}>
    <path d="M4 7h16" />
    <path d="M7 12h10" />
    <path d="M10 17h4" />
  </svg>
)

export const MicIcon = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base} strokeWidth={1.5}>
    <rect className="mic-body" x="9" y="3.5" width="6" height="11" rx="3" />
    <path d="M6 11.5a6 6 0 0 0 12 0" />
    <path d="M12 17.5v3" />
  </svg>
)
