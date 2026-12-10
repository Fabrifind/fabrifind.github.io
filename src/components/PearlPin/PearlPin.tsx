import { useId } from 'react'

type Props = { size?: number; needle?: number; className?: string }

/** A pearl-head pin: a soft round head with a highlight and a short needle below it. */
export function PearlPin({ size = 14, needle = 8, className }: Props) {
  const id = useId()
  const h = size + needle
  return (
    <svg
      className={className}
      width={size}
      height={h}
      viewBox={`0 0 ${size} ${h}`}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={id} cx="0.36" cy="0.32" r="0.75">
          <stop offset="0" stopColor="var(--paper)" />
          <stop offset="0.45" stopColor="var(--pearl-glow)" />
          <stop offset="0.85" stopColor="var(--pearl-shade)" />
          <stop offset="1" stopColor="var(--pearl-edge)" />
        </radialGradient>
      </defs>
      <line
        x1={size / 2}
        y1={size * 0.7}
        x2={size / 2}
        y2={h - 0.5}
        stroke="rgba(var(--ink-rgb), 0.45)"
        strokeWidth="0.9"
        strokeLinecap="round"
      />
      <circle cx={size / 2} cy={size / 2} r={size / 2 - 0.6} fill={`url(#${id})`} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={size / 2 - 0.6}
        fill="none"
        stroke="rgba(var(--ink-rgb), 0.18)"
        strokeWidth="0.6"
      />
      <ellipse
        cx={size * 0.36}
        cy={size * 0.32}
        rx={size * 0.13}
        ry={size * 0.09}
        fill="var(--paper)"
        opacity="0.95"
      />
    </svg>
  )
}
