import styles from './SketchPad.module.css'

/** "Your sketch": the panel's frame, kept empty for now. */
export function SketchPad() {
  return (
    <section className={styles.panel} aria-labelledby="sketch-title">
      <h2 id="sketch-title" className={styles.title}>
        Your sketch
      </h2>
      <div className={styles.frame} />
    </section>
  )
}
