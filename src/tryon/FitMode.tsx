// Fit mode (open Try It On with ?fit=1): a tool for tuning how each garment sits
// on the dress form. Drag the anchor dots, nudge with the sliders or arrow keys,
// then "Copy JSON" and paste the entry into public/tryon/tryon.json.
// Nothing here renders without ?fit=1.

import { useEffect, useRef, useState } from 'react'
import { fitChanged, garmentAsset, useFitVersion, useTryonData, type AnchorName, type Pt } from './assets'
import { layoutOf, type Placed, type Scene } from './render'
import styles from './FitMode.module.css'

const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d

type DotsProps = {
  scene: Scene
  size: { w: number; h: number }
  garment: string | null
  pointIn: (e: { clientX: number; clientY: number }) => readonly [number, number]
}

/** Draggable anchor dots: hollow for the form, filled for the garment being tuned. */
export function FitDots({ scene, size, garment, pointIn }: DotsProps) {
  useFitVersion()
  const drag = useRef<{ placed: Placed; set: (p: Pt) => void } | null>(null)
  if (!size.w) return null
  const L = layoutOf(scene, size.w, size.h)
  const gi = scene.items.findIndex((it) => it.asset.id === garment)

  const dots: { key: string; p: Pt; placed: Placed; kind: 'form' | 'garment'; set: (p: Pt) => void }[] = []
  ;(Object.entries(scene.form.anchors) as [AnchorName, Pt][]).forEach(([name, p]) =>
    dots.push({
      key: `form-${name}`,
      p,
      placed: L.form,
      kind: 'form',
      set: (q) => {
        scene.form.anchors[name] = q
        scene.form.tuned = true
      },
    }),
  )
  if (gi >= 0) {
    const g = scene.items[gi].asset
    ;(Object.entries(g.anchors) as [AnchorName, Pt][]).forEach(([name, p]) => {
      // waist dots on a dress or top don't change its fit; leave them out to keep the stage clear
      if (g.type !== 'skirt' && name.startsWith('waist')) return
      dots.push({
        key: `g-${name}`,
        p,
        placed: L.garments[gi].placed,
        kind: 'garment',
        set: (q) => {
          g.anchors[name] = q
          g.tuned = true
        },
      })
    })
  }

  return (
    <div className={styles.dots}>
      {dots.map((d) => (
        <span
          key={d.key}
          className={`${styles.dot} ${d.kind === 'form' ? styles.formDot : styles.garmentDot}`}
          style={{ left: d.placed.x + d.p[0] * d.placed.s, top: d.placed.y + d.p[1] * d.placed.s }}
          title={d.key.replace(/^(form|g)-/, d.kind === 'form' ? 'form ' : 'garment ')}
          onPointerDown={(e) => {
            e.preventDefault()
            e.currentTarget.setPointerCapture(e.pointerId)
            // the garment refits as its anchors move: map the pointer with the placement from the start of the drag
            drag.current = { placed: d.placed, set: d.set }
          }}
          onPointerMove={(e) => {
            const dr = drag.current
            if (!dr) return
            const [x, y] = pointIn(e)
            dr.set([round((x - dr.placed.x) / dr.placed.s, 1), round((y - dr.placed.y) / dr.placed.s, 1)])
            fitChanged()
          }}
          onPointerUp={() => {
            drag.current = null
          }}
        />
      ))}
    </div>
  )
}

type PanelProps = { garments: string[]; active: string | null; onActive: (id: string) => void }

/** Sliders, arrow keys and "Copy JSON" for the garment being tuned. */
export function FitPanel({ garments, active, onActive }: PanelProps) {
  useFitVersion()
  const data = useTryonData()
  const [copied, setCopied] = useState<string | null>(null)
  const g = data && active ? garmentAsset(data.tryon, active) : undefined

  useEffect(() => {
    if (!g) return
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && (t as HTMLInputElement).type !== 'range') return
      const step = e.shiftKey ? 1 : 0.2
      const n = g.nudge
      if (e.key === 'ArrowLeft') n.x = round(n.x - step)
      else if (e.key === 'ArrowRight') n.x = round(n.x + step)
      else if (e.key === 'ArrowUp') n.y = round(n.y - step)
      else if (e.key === 'ArrowDown') n.y = round(n.y + step)
      else if (e.key === '[' || e.key === '-') n.scale = round(n.scale - (e.shiftKey ? 0.02 : 0.005), 3)
      else if (e.key === ']' || e.key === '=' || e.key === '+') n.scale = round(n.scale + (e.shiftKey ? 0.02 : 0.005), 3)
      else return
      e.preventDefault()
      g.tuned = true
      fitChanged()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [g])

  const copy = async (what: 'garment' | 'form') => {
    if (!data) return
    const entry = what === 'garment' && g ? { ...g, tuned: true } : { ...data.tryon.form, tuned: true }
    const text = JSON.stringify(entry, null, 2)
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      window.prompt('Copy this entry:', text)
    }
    setCopied(what)
    window.setTimeout(() => setCopied(null), 1600)
  }

  const slider = (label: string, key: 'x' | 'y' | 'scale', min: number, max: number, step: number) =>
    g && (
      <label className={styles.row}>
        <span className={styles.key}>{label}</span>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={g.nudge[key]}
          onChange={(e) => {
            g.nudge[key] = Number(e.target.value)
            g.tuned = true
            fitChanged()
          }}
        />
        <span className={styles.value}>{g.nudge[key]}</span>
      </label>
    )

  return (
    <section className={styles.panel} aria-label="Fit mode">
      <p className={styles.title}>fit mode</p>
      {garments.length ? (
        <>
          {garments.length > 1 && (
            <div className={styles.which}>
              {garments.map((id) => (
                <button key={id} type="button" aria-pressed={id === active} onClick={() => onActive(id)}>
                  {data ? garmentAsset(data.tryon, id)?.name ?? id : id}
                </button>
              ))}
            </div>
          )}
          {slider('x %', 'x', -15, 15, 0.1)}
          {slider('y %', 'y', -15, 15, 0.1)}
          {slider('scale', 'scale', 0.6, 1.6, 0.005)}
          <p className={styles.help}>
            arrows move 0.2% (shift: 1%) · [ ] scale · drag the dots: hollow = form, filled = garment
          </p>
        </>
      ) : (
        <p className={styles.help}>pick a garment to tune it · drag the hollow dots to move the form's anchors</p>
      )}
      <div className={styles.buttons}>
        <button type="button" onClick={() => copy('garment')} disabled={!g}>
          {copied === 'garment' ? 'copied' : 'Copy JSON'}
        </button>
        <button type="button" onClick={() => copy('form')}>
          {copied === 'form' ? 'copied' : 'Copy form JSON'}
        </button>
      </div>
    </section>
  )
}
