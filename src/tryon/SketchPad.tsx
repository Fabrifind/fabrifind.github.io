import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { byId } from '../data/materials'
import { TOILE, tileImage } from './fabricTile'
import { useSaveToProjects } from '../projects/ProjectsContext'
import { canvasToSketch } from '../projects/image'
import { token } from '../styles/token'
import styles from './SketchPad.module.css'

const SIZE = 640
const ink = () => token('--ink', '#4A2A33')
const white = () => token('--white', '#FFFFFF')
const EXAMPLE_KEY = 'mf-sketch-example-seen'
/** how much of the cloth tile shows per canvas pixel: enough weave to read at this size */
const TEXTURE_SCALE = 0.55

type Tool = 'pen' | 'fill' | 'eraser'

/** The example the pad opens with the first time: a simple sleeveless dress, closed shapes ready to fill. */
function drawExample(g: CanvasRenderingContext2D) {
  g.save()
  g.strokeStyle = ink()
  g.lineWidth = 3
  g.lineJoin = 'round'
  g.lineCap = 'round'
  g.beginPath()
  // bodice
  g.moveTo(262, 120)
  g.quadraticCurveTo(320, 150, 378, 120)
  g.lineTo(392, 190)
  g.quadraticCurveTo(384, 240, 372, 270)
  g.lineTo(268, 270)
  g.quadraticCurveTo(256, 240, 248, 190)
  g.closePath()
  // straps
  g.moveTo(262, 120)
  g.lineTo(268, 74)
  g.moveTo(378, 120)
  g.lineTo(372, 74)
  // skirt
  g.moveTo(268, 270)
  g.quadraticCurveTo(200, 420, 158, 548)
  g.quadraticCurveTo(320, 580, 482, 548)
  g.quadraticCurveTo(440, 420, 372, 270)
  g.stroke()
  // a few fold lines
  g.lineWidth = 1.6
  g.beginPath()
  g.moveTo(300, 290)
  g.quadraticCurveTo(286, 420, 262, 552)
  g.moveTo(342, 290)
  g.quadraticCurveTo(360, 420, 384, 554)
  g.stroke()
  g.restore()
}

/** Flood fill from (x, y) with the cloth, tolerating the soft edges of drawn lines. */
function fillWithCloth(g: CanvasRenderingContext2D, x: number, y: number, cloth: HTMLImageElement) {
  const img = g.getImageData(0, 0, SIZE, SIZE)
  const d = img.data
  const i0 = (y * SIZE + x) * 4
  const seed = [d[i0], d[i0 + 1], d[i0 + 2]]
  const lum = (i: number) => 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]
  const seedLum = 0.3 * seed[0] + 0.59 * seed[1] + 0.11 * seed[2]
  const near = (i: number) => Math.abs(d[i] - seed[0]) + Math.abs(d[i + 1] - seed[1]) + Math.abs(d[i + 2] - seed[2]) < 90

  // the cloth, tiled at the pad's size
  const c = document.createElement('canvas')
  c.width = SIZE
  c.height = SIZE
  const cg = c.getContext('2d')!
  const pattern = cg.createPattern(cloth, 'repeat')!
  pattern.setTransform(new DOMMatrix().scale(TEXTURE_SCALE))
  cg.fillStyle = pattern
  cg.fillRect(0, 0, SIZE, SIZE)
  const t = cg.getImageData(0, 0, SIZE, SIZE).data

  const inside = new Uint8Array(SIZE * SIZE)
  const stack = [y * SIZE + x]
  while (stack.length) {
    const p = stack.pop()!
    if (inside[p]) continue
    if (!near(p * 4)) continue
    inside[p] = 1
    const px = p % SIZE
    if (px > 0) stack.push(p - 1)
    if (px < SIZE - 1) stack.push(p + 1)
    if (p >= SIZE) stack.push(p - SIZE)
    if (p < SIZE * (SIZE - 1)) stack.push(p + SIZE)
  }

  // paint the region, then blend into the anti-aliased pixels along its border
  const inkLum = 0.3 * 0x4a + 0.59 * 0x2a + 0.11 * 0x33
  for (let p = 0; p < inside.length; p++) {
    const i = p * 4
    if (inside[p]) {
      d[i] = t[i]
      d[i + 1] = t[i + 1]
      d[i + 2] = t[i + 2]
      continue
    }
    const px = p % SIZE
    const edge =
      (px > 0 && inside[p - 1]) ||
      (px < SIZE - 1 && inside[p + 1]) ||
      (p >= SIZE && inside[p - SIZE]) ||
      (p < SIZE * (SIZE - 1) && inside[p + SIZE])
    if (!edge) continue
    const a = Math.min(1, Math.max(0, (lum(i) - inkLum) / (seedLum - inkLum || 1)))
    d[i] = d[i] * (1 - a) + t[i] * a
    d[i + 1] = d[i + 1] * (1 - a) + t[i + 1] * a
    d[i + 2] = d[i + 2] * (1 - a) + t[i + 2] * a
  }
  g.putImageData(img, 0, 0)
}

/** "Your sketch": draw or upload, then fill closed shapes with the selected fabric. */
export function SketchPad({ fabric }: { fabric: string | null }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [tab, setTab] = useState<'draw' | 'upload'>('draw')
  const [tool, setTool] = useState<Tool>('pen')
  const [note, setNote] = useState<string | null>(null)
  const last = useRef<{ x: number; y: number; mx: number; my: number } | null>(null)
  const fabricName = fabric ? byId(fabric)?.name ?? fabric : null

  const ctx = () => canvas.current?.getContext('2d', { willReadFrequently: true }) ?? null

  const blank = () => {
    const g = ctx()
    if (!g) return
    g.fillStyle = white()
    g.fillRect(0, 0, SIZE, SIZE)
  }

  // once per pad (StrictMode runs effects twice in development; the canvas keeps its pixels)
  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    blank()
    let seen = false
    try {
      seen = window.localStorage.getItem(EXAMPLE_KEY) === '1'
      window.localStorage.setItem(EXAMPLE_KEY, '1')
    } catch {
      /* storage off: show the example every time */
    }
    const g = ctx()
    if (g && !seen) drawExample(g)
  }, [])

  useEffect(() => {
    if (!note) return
    const t = window.setTimeout(() => setNote(null), 2600)
    return () => clearTimeout(t)
  }, [note])

  const at = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return {
      x: Math.round(((e.clientX - r.left) / r.width) * SIZE),
      y: Math.round(((e.clientY - r.top) / r.height) * SIZE),
    }
  }

  const style = (g: CanvasRenderingContext2D) => {
    g.lineCap = 'round'
    g.lineJoin = 'round'
    g.strokeStyle = tool === 'eraser' ? white() : ink()
    g.lineWidth = tool === 'eraser' ? 24 : 3
  }

  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    const g = ctx()
    if (!g) return
    const p = at(e)
    if (tool === 'fill') {
      const x = Math.min(SIZE - 1, Math.max(0, p.x))
      const y = Math.min(SIZE - 1, Math.max(0, p.y))
      tileImage(fabric ?? TOILE).then(
        (img) => fillWithCloth(g, x, y, img),
        () => setNote('couldn’t load that fabric'),
      )
      return
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    last.current = { x: p.x, y: p.y, mx: p.x, my: p.y }
    style(g)
    g.beginPath()
    g.arc(p.x, p.y, g.lineWidth / 2, 0, Math.PI * 2)
    g.fillStyle = g.strokeStyle
    g.fill()
  }

  // smooth pen: curves through the midpoints of successive samples
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const g = ctx()
    const l = last.current
    if (!g || !l) return
    const p = at(e)
    const mx = (l.x + p.x) / 2
    const my = (l.y + p.y) / 2
    style(g)
    g.beginPath()
    g.moveTo(l.mx, l.my)
    g.quadraticCurveTo(l.x, l.y, mx, my)
    g.stroke()
    last.current = { x: p.x, y: p.y, mx, my }
  }

  const up = () => {
    last.current = null
  }

  const upload = (file: File | undefined) => {
    if (!file) return
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const g = ctx()
      if (g) {
        blank()
        const s = Math.min(SIZE / img.width, SIZE / img.height) * 0.94
        const w = img.width * s
        const h = img.height * s
        g.drawImage(img, (SIZE - w) / 2, (SIZE - h) / 2, w, h)
      }
      URL.revokeObjectURL(url)
      setTab('draw')
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      setNote('that file isn’t an image we can open')
    }
    img.src = url
  }

  const openSave = useSaveToProjects()
  const save = (from?: HTMLElement) => {
    const c = canvas.current
    if (!c) return
    // ~900px JPEG, so a sketch fits comfortably in browser storage
    openSave({ kind: 'sketch', image: canvasToSketch(c), fabric }, from)
  }

  const TOOLS: { id: Tool | 'clear'; label: string }[] = [
    { id: 'pen', label: 'pen' },
    { id: 'fill', label: 'fill with fabric' },
    { id: 'eraser', label: 'eraser' },
    { id: 'clear', label: 'clear' },
  ]

  return (
    <section className={styles.panel} aria-labelledby="sketch-title">
      <div className={styles.head}>
        <h2 id="sketch-title" className={styles.title}>
          Your sketch
        </h2>
        <div className={styles.tabs} role="tablist" aria-label="Sketch">
          {(['draw', 'upload'] as const).map((t, i) => (
            <span key={t} className={styles.tabItem}>
              {i > 0 && <span aria-hidden="true">·</span>}
              <button
                type="button"
                role="tab"
                aria-selected={tab === t}
                className={styles.tab}
                onClick={() => setTab(t)}
              >
                {t === 'draw' ? 'Draw' : 'Upload'}
              </button>
            </span>
          ))}
        </div>
      </div>

      <div className={styles.canvasWrap}>
        <canvas
          ref={canvas}
          width={SIZE}
          height={SIZE}
          className={`${styles.canvas} ${tool === 'fill' ? styles.filling : ''}`}
          aria-label={`Sketch pad. ${tool === 'fill' ? `Click inside a shape to fill it with ${fabricName ?? 'plain toile'}.` : 'Draw with the pointer.'}`}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        />
        {tab === 'upload' && (
          <label className={styles.drop}>
            <input
              type="file"
              accept="image/*"
              className="visually-hidden"
              onChange={(e) => {
                upload(e.target.files?.[0])
                e.target.value = ''
              }}
            />
            <span className={styles.dropText}>choose a sketch image</span>
            <span className={styles.dropHint}>it’s fitted into the square; then fill it with fabric</span>
          </label>
        )}
      </div>

      <div className={styles.tools} role="group" aria-label="Sketch tools">
        {TOOLS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={styles.tool}
            aria-pressed={t.id !== 'clear' ? tool === t.id : undefined}
            onClick={() => {
              if (t.id === 'clear') blank()
              else {
                setTool(t.id)
                setTab('draw')
              }
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tool === 'fill' && (
        <p className={styles.fillWith}>filling with {fabricName ?? 'plain toile (pick a fabric to use it)'}</p>
      )}
      <div className={styles.footer}>
        <button type="button" className={styles.save} onClick={(e) => save(e.currentTarget)}>
          save sketch
        </button>
        <span className={styles.note} role="status">
          {note ?? ''}
        </span>
      </div>
      <p className={styles.next}>Coming next: see your own sketch worn on the model.</p>
    </section>
  )
}
