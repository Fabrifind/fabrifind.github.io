import styles from './Polaroid.module.css'

/** The person's reference photo as a small taped polaroid. */
export function Polaroid({ src }: { src: string | null }) {
  return (
    <figure className={styles.polaroid}>
      <span className={styles.tape} aria-hidden="true" />
      {src ? (
        <img src={src} alt="Your reference photo" />
      ) : (
        <span className={styles.missing}>your photo stays on the device you added it from</span>
      )}
    </figure>
  )
}
