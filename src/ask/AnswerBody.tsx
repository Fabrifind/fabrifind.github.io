import { Fragment, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { byId } from '../data/materials'
import { heroPhotoUrl } from '../fabric/texture'
import { useProjects } from '../projects/ProjectsContext'
import { chapterTitle } from '../projects/store'
import type { AskMessage, CitedSource } from './api'
import styles from '../pages/AskFabrifind.module.css'

const LABEL_CLASS: Record<string, string> = {
  'Material Data': styles.lblData,
  'Research-Based': styles.lblResearch,
  'External Research': styles.lblResearch,
  Reported: styles.lblReported,
  'To Verify': styles.lblVerify,
  'Textile Basics': styles.lblBasics,
}

const GROUPS: { kind: CitedSource['kind']; label: string }[] = [
  { kind: 'library', label: 'Fabrifind library' },
  { kind: 'curated', label: 'Curated research' },
  { kind: 'web', label: 'Web' },
]

const isInternal = (url: string) => url.startsWith('/')
const MATERIAL_LINK = /\s?\((\/material\/([a-z0-9-]+))\)/g

/** The answer as plain text, for copying and saving: no **, [labels] or [n]. */
export function plainAnswer(text: string) {
  return text
    .replace(MATERIAL_LINK, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\s?\[(\d{1,2})\]/g, '')
    .replace(/\[(Material Data|Research-Based|External Research|Reported|To Verify|Textile Basics)\]/g, '($1)')
    .replace(/[ \t]+\n/g, '\n')
    .trim()
}

/** Materials the answer links to, then the library pages among its sources. */
function linkedMaterials(msg: AskMessage): string[] {
  const ids: string[] = []
  const add = (id: string) => byId(id) && !ids.includes(id) && ids.push(id)
  for (const m of msg.text.matchAll(MATERIAL_LINK)) add(m[2])
  for (const s of msg.sources ?? []) {
    const m = s.url.match(/^\/material\/([a-z0-9-]+)/)
    if (m) add(m[1])
  }
  return ids.slice(0, 4)
}

function Chip({ id }: { id: string }) {
  const [failed, setFailed] = useState(false)
  const name = byId(id)!.name.replace(/\(.*?\)|\/.*$/g, '').trim()
  return (
    <Link to={`/material/${id}`} className={styles.chip}>
      <span className={styles.chipPhoto} aria-hidden="true">
        {!failed && <img src={heroPhotoUrl(id)} alt="" onError={() => setFailed(true)} draggable={false} />}
      </span>
      {name}
    </Link>
  )
}

/** A Fabrifind reply: paragraphs and lists with claim labels and numbered citations; material chips; sources; actions. */
export function AnswerBody({ msg }: { msg: AskMessage }) {
  const sources = msg.sources ?? []
  const [open, setOpen] = useState(false)
  const [lit, setLit] = useState<number | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const showSource = (n: number) => {
    setOpen(true)
    setLit(n)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setLit(null), 2200)
    window.setTimeout(() => document.getElementById(`src-${msg.id}-${n}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60)
  }

  /** **bold**, [Label] tags, [n] citations, inline; (/material/x) links become chips below. */
  const inline = (text: string, key: string): ReactNode[] => {
    const out: ReactNode[] = []
    const re = /\*\*(.+?)\*\*|\[(Material Data|Research-Based|External Research|Reported|To Verify|Textile Basics)\]|\[(\d{1,2})\]|\s?\((\/material\/[a-z0-9-]+)\)/g
    let last = 0
    let m: RegExpExecArray | null
    let i = 0
    while ((m = re.exec(text))) {
      if (m.index > last) out.push(<Fragment key={`${key}t${i++}`}>{text.slice(last, m.index)}</Fragment>)
      if (m[1]) out.push(<strong key={`${key}b${i}`}>{inline(m[1], `${key}b${i++}`)}</strong>)
      else if (m[2])
        out.push(
          <span key={`${key}l${i++}`} className={`${styles.label} ${LABEL_CLASS[m[2]]}`}>
            {m[2] === 'Textile Basics' ? 'Textile basics' : m[2]}
          </span>,
        )
      else if (m[3]) {
        const s = sources.find((x) => x.n === Number(m![3]))
        if (s)
          out.push(
            <button
              key={`${key}c${i++}`}
              type="button"
              className={styles.cite}
              title={s.title}
              aria-label={`Source ${s.n}: ${s.title}`}
              onClick={() => showSource(s.n)}
            >
              {s.n}
            </button>,
          )
      }
      last = re.lastIndex
    }
    if (last < text.length) out.push(<Fragment key={`${key}t${i++}`}>{text.slice(last)}</Fragment>)
    return out
  }

  const blocks: ReactNode[] = []
  let list: string[] = []
  const flush = (k: number) => {
    if (!list.length) return
    blocks.push(
      <ul key={`ul${k}`} className={styles.points}>
        {list.map((li, j) => (
          <li key={j}>{inline(li, `li${k}-${j}`)}</li>
        ))}
      </ul>,
    )
    list = []
  }
  msg.text.split('\n').forEach((line, k) => {
    const bullet = line.match(/^\s*(?:[-•*]|\d+\.)\s+(.*)$/)
    if (bullet) list.push(bullet[1])
    else {
      flush(k)
      if (line.trim()) blocks.push(<p key={`p${k}`}>{inline(line, `p${k}`)}</p>)
    }
  })
  flush(-1)

  // answers with fabric cards don't repeat them as chips
  const chips = msg.local?.fabrics?.length ? [] : linkedMaterials(msg)

  return (
    <>
      <div className={styles.answer}>{blocks}</div>

      {chips.length > 0 && (
        <div className={styles.chips}>
          {chips.map((id) => (
            <Chip key={id} id={id} />
          ))}
        </div>
      )}

      {sources.length > 0 && (
        <div className={styles.sources}>
          <button type="button" className={styles.sourcesBtn} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            <span className={styles.caret} aria-hidden="true">
              ▾
            </span>
            {sources.length} {sources.length === 1 ? 'source' : 'sources'}
          </button>
          {open && (
            <div className={styles.sourceList}>
              {GROUPS.map((g) => {
                const inGroup = sources.filter((s) => s.kind === g.kind)
                if (!inGroup.length) return null
                return (
                  <div key={g.kind} className={styles.sourceGroup}>
                    <p className={styles.groupLabel}>{g.label}</p>
                    <ol>
                      {inGroup.map((s) => (
                        <li key={s.n} id={`src-${msg.id}-${s.n}`} className={lit === s.n ? styles.lit : undefined}>
                          <span className={styles.srcN}>{s.n}</span>
                          <span>
                            {isInternal(s.url) ? (
                              <Link to={s.url} className={styles.srcTitle}>
                                {s.title}
                              </Link>
                            ) : (
                              <a href={s.url} target="_blank" rel="noopener noreferrer" className={styles.srcTitle}>
                                {s.title}
                              </a>
                            )}
                            <span className={styles.publisher}>
                              {s.publisher}
                              {s.date && ` · ${s.date.slice(0, 10)}`}
                              {s.status && ` · ${s.status}`}
                            </span>
                          </span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </>
  )
}

/** Copy and Save to project, under an answer. */
export function AnswerActions({ msg, question }: { msg: AskMessage; question?: string }) {
  const [copied, setCopied] = useState(false)
  const projects = useProjects()
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(plainAnswer(msg.text))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      /* no clipboard here: nothing to do */
    }
  }
  const save = (btn: HTMLElement) => {
    const ch = projects.active ?? projects.chapters[0]
    if (!ch) {
      projects.openSave({ kind: 'new-chapter' }, btn)
      return
    }
    const text = `${question ? `Ask Fabrifind: ${question}\n\n` : ''}${plainAnswer(msg.text)}`
    const item = projects.addItem(ch.id, { type: 'note', text, kind: 'note' })
    if (item)
      projects.toast({
        text: `Saved to ${chapterTitle(ch)}`,
        action: { label: 'undo', onClick: () => projects.removeItem(ch.id, item.id, { quiet: true }) },
      })
  }
  return (
    <div className={styles.actions}>
      <button type="button" className={styles.action} onClick={copy}>
        {copied ? 'Copied' : 'Copy'}
      </button>
      <button type="button" className={styles.action} onClick={(e) => save(e.currentTarget)}>
        Save to project
      </button>
    </div>
  )
}
