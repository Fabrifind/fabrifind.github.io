/**
 * Motion props for page content. The content is drawn from the very first frame: on the
 * landing it sits behind the closed blind and is simply uncovered as the blind rises, so
 * there's never an empty screen waiting for it to fade in. The arguments are kept so
 * callers can stay as they are.
 */
export function useReveal() {
  return (_delay = 0, _opts: { y?: number; duration?: number } = {}) => ({
    initial: false as const,
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0 },
  })
}
