// Canvas drawing and SVG pictures built as text can't use var(--…), so they
// read a colour from tokens.css here when they draw. The fallback is only for
// the moment before the stylesheet has loaded.
export function token(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return v || fallback
}
