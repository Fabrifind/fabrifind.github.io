import type { ReactNode } from 'react'
import styles from './PageHeading.module.css'

type Props = { script: string; title: ReactNode; id?: string; as?: 'h1' | 'h2'; align?: 'left' | 'centre' }

/** A small script line over a serif title, as on the landing. */
export function PageHeading({ script, title, id, as: H = 'h2', align = 'centre' }: Props) {
  return (
    <header className={`${styles.heading} ${align === 'left' ? styles.left : ''}`}>
      <p className={styles.script}>{script}</p>
      <H id={id} className={styles.title}>
        {title}
      </H>
    </header>
  )
}
