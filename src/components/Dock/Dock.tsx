import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { useCompare } from '../../compare/CompareContext'
import { CompareTray } from '../CompareTray/CompareTray'
import { DRAG_TYPE } from '../SwatchCard/SwatchCard'
import styles from './Dock.module.css'

/** Pages where cards can be pinned for comparing: Results, the Swatch Library, each material page. */
const comparable = (p: string) => p === '/discover' || p === '/library' || /^\/material\/[^/]+\/?$/.test(p)

/** True while a swatch card is being dragged, so an empty tray can open to catch it. */
function useCardDrag(enabled: boolean) {
  const [dragging, setDragging] = useState(false)
  useEffect(() => {
    if (!enabled) return setDragging(false)
    const start = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes(DRAG_TYPE)) setDragging(true)
    }
    const end = () => setDragging(false)
    document.addEventListener('dragstart', start)
    document.addEventListener('dragend', end)
    document.addEventListener('drop', end)
    return () => {
      document.removeEventListener('dragstart', start)
      document.removeEventListener('dragend', end)
      document.removeEventListener('drop', end)
    }
  }, [enabled])
  return dragging
}

/** Tucks away while scrolling down; back on scrolling up or once scrolling stops. */
function useTuck(hold: boolean) {
  const [tucked, setTucked] = useState(false)
  useEffect(() => {
    if (hold) return setTucked(false)
    let last = window.scrollY
    let idle: number | undefined
    const onScroll = () => {
      const y = window.scrollY
      if (y > last + 4 && y > 80) setTucked(true)
      else if (y < last - 4) setTucked(false)
      last = y
      window.clearTimeout(idle)
      idle = window.setTimeout(() => setTucked(false), 450)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.clearTimeout(idle)
    }
  }, [hold])
  return tucked
}

/**
 * The pinned materials along the bottom, once at least one is pinned. (The
 * floating icon bar that used to sit here is retired: the header covers it.
 * FloatingBar is kept, just not rendered.) Its height is shared as --dock-h so
 * every page keeps that much room at the bottom and nothing sits underneath it.
 */
export function Dock() {
  const { pathname } = useLocation()
  const { ids } = useCompare()
  const ref = useRef<HTMLDivElement>(null)
  const [focused, setFocused] = useState(false)

  // only once something is pinned (the old drag-to-open tray, useCardDrag, is kept but off)
  const tray = pathname !== '/compare' && ids.length > 0
  const tucked = useTuck(focused)

  // the dock's full height (with its gap from the edge), for the page padding
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const root = document.documentElement
    const measure = () => {
      const bottom = parseFloat(getComputedStyle(el).bottom) || 0
      root.style.setProperty('--dock-h', el.offsetHeight ? `${Math.ceil(el.offsetHeight + bottom)}px` : '0px')
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
      root.style.removeProperty('--dock-h')
    }
  }, [])

  return (
    <div
      ref={ref}
      className={`${styles.dock} ${tucked ? styles.tucked : ''}`}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false)
      }}
    >
      <AnimatePresence initial={false}>{tray && <CompareTray key="tray" />}</AnimatePresence>
    </div>
  )
}
