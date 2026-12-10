import { useIntro } from './IntroProvider'

/** Motion props for the staggered arrival of page content after the blind rises. */
export function useReveal() {
  const { contentVisible, instant } = useIntro()
  return (delay = 0, { y = 10, duration = 0.45 } = {}) => ({
    initial: false as const,
    animate: contentVisible ? { opacity: 1, y: 0 } : { opacity: 0, y },
    transition: instant
      ? { duration: 0 }
      : { duration, delay: contentVisible ? delay : 0, ease: [0.22, 1, 0.36, 1] as const },
  })
}
