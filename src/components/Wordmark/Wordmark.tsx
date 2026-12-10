import wordmark from '../../assets/brand/fabrifind-wordmark.png'
import styles from './Wordmark.module.css'

const shape = `url(${wordmark})`

/**
 * The Fabrifind wordmark. The PNG is used only as a shape (a mask); the colour
 * comes from --logo in tokens.css, so changing that token recolours the logo.
 * Size it by setting a height; the width follows.
 */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      className={className ? `${styles.mark} ${className}` : styles.mark}
      style={{ WebkitMaskImage: shape, maskImage: shape }}
      aria-hidden="true"
    />
  )
}
