import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { Material } from '../../data/materials'
import { useSaved } from '../../saved/SavedContext'
import { useAddSample } from '../../saved/useAddSample'
import { CONFIRM, samplePrice, sampleSize, sellerCity, sellerLabel } from '../../saved/sample'
import { inrText, sellsPieces } from '../../material/profile'
import styles from './AddSample.module.css'

/** The listings a sample can be asked for (sellers of finished pieces are contacted instead). */
export const sampleListings = (m: Material) => m.sourcing.filter((s) => !sellsPieces(s))

type Props = {
  material: Material
  /** the page's own button look */
  className?: string
  /** called after a sample was added */
  onAdded?: () => void
}

/**
 * "Add sample" for a whole material (wishlist cards, the empty sample bag).
 * One seller: adds straight away. Several: a small list to choose one. None: "No samples available".
 */
export function AddSample({ material: m, className = '', onAdded }: Props) {
  const { inBag } = useSaved()
  const add = useAddSample()
  const [open, setOpen] = useState(false)
  // the list opens to the left when it would run off the right edge of the screen
  const [flip, setFlip] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const menuId = useId()
  const listings = sampleListings(m)
  const added = listings.filter((s) => inBag(m.id, s.seller, s.product))
  const anyIn = added.length > 0
  const allIn = listings.length > 0 && added.length === listings.length

  useLayoutEffect(() => {
    if (!open) return setFlip(false)
    const r = menu.current?.getBoundingClientRect()
    if (r && r.right > window.innerWidth - 12) setFlip(true)
  }, [open])
  // inside a scrolling area (the chat), bring the whole list into view
  useEffect(() => {
    if (open) menu.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [open, flip])

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        btn.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!listings.length)
    return (
      <button type="button" className={`${styles.btn} ${className}`} disabled>
        No samples available
      </button>
    )

  const several = listings.length > 1
  const onClick = () => {
    if (several) return setOpen((v) => !v)
    if (add(m.id, listings[0], btn.current)) onAdded?.()
  }

  return (
    <div className={styles.wrap} ref={wrap}>
      <button
        ref={btn}
        type="button"
        className={`${styles.btn} ${anyIn ? styles.in : ''} ${className}`}
        disabled={allIn}
        aria-expanded={several ? open : undefined}
        aria-controls={several && open ? menuId : undefined}
        aria-label={anyIn ? `${m.name} sample is in your bag${several && !allIn ? ', add from another seller' : ''}` : `Add a ${m.name} sample`}
        onClick={onClick}
      >
        {anyIn ? 'In your bag' : 'Add sample'}
        {several && !allIn && (
          <span className={styles.chev} aria-hidden="true">
            ▾
          </span>
        )}
      </button>
      {several && open && (
        <div
          ref={menu}
          id={menuId}
          className={`${styles.menu} ${flip ? styles.flip : ''}`}
          role="group" aria-label={`Choose a seller for ${m.name}`}>
          <p className={styles.menuHead}>Choose a seller</p>
          <ul className={styles.options}>
            {listings.map((s) => {
              const inIt = inBag(m.id, s.seller, s.product)
              const city = sellerCity(s)
              const size = sampleSize(s)
              const price = samplePrice(s)
              const twin = listings.filter((x) => x.seller === s.seller).length > 1
              return (
                <li key={`${s.seller}|${s.product}`}>
                  <button
                    type="button"
                    className={styles.option}
                    disabled={inIt}
                    onClick={(e) => {
                      if (add(m.id, s, e.currentTarget)) {
                        setOpen(false)
                        onAdded?.()
                      }
                    }}
                  >
                    <span className={styles.optName}>
                      {sellerLabel(s)}
                      {twin && <span className={styles.optMeta}> · {s.product}</span>}
                    </span>
                    <span className={styles.optMeta}>
                      {[city, size ?? `Size: ${CONFIRM.toLowerCase()}`, price != null ? inrText(price) : null]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                    <span className={styles.optAct}>{inIt ? 'In your bag' : 'Add'}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
