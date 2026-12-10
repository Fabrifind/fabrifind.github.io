import { motion } from 'framer-motion'
import { useIntro } from '../../intro/IntroProvider'
import { FabricLabel } from './FabricLabel'

/** The label as it lives on the blind and flies to the nav. */
export function IntroLabel() {
  const { mv, labelTextRef, logoInNav } = useIntro()
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 35,
        display: 'grid',
        placeItems: 'center',
        pointerEvents: 'none',
        visibility: logoInNav ? 'hidden' : 'visible',
      }}
    >
      <motion.div
        style={{
          x: mv.labelX,
          y: mv.labelY,
          scale: mv.labelScale,
          opacity: mv.labelOpacity,
          willChange: 'transform',
        }}
      >
        <FabricLabel ref={labelTextRef} deco={mv.labelDeco} />
      </motion.div>
    </div>
  )
}
