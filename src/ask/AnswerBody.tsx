import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { AskMessage, CitedSource } from './api'
import styles from '../pages/AskFabrifind.module.css'

const LABEL_CLASS: Record<string, string> = {
  'Material Data': styles.lblData,
  'Research-Based': styles.lblResearch,
  'External Research': styles.lblExternal,
  Reported: styles.lblReported,
  'To Verify': styles.lblVerify,
}

const KIND: Record<CitedSource['kind'], string> = {
  library: 'Fabrifind library',
  curated: 'Curated research',
  web: 'Live web research',
}

const isInternal = (url: string) => url.startsWith('/')

/** **bold**, [Label] chips, [n] citations and (/material/x) links, inline. */
function inline(text: string, msgId: string, sources: CitedSource[], key: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /\*\*(.+?)\*\*|\[(Material Data|Research-Based|External Research|Reported|To Verify)\]|\[(\d{1,2})\]|\s?\((\/material\/[a-z0-9-]+)\)/g
  let last = 0
  let m: RegExpExecArray | null
  let i = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(<Fragment key={`${key}t${i++}`}>{text.slice(last, m.index)}</Fragment>)
    if (m[1]) out.push(<strong key={`${key}b${i}`}>{inline(m[1], msgId, sources, `${key}b${i++}`)}</strong>)
    else if (m[2]) out.push(<span key={`${key}l${i++}`} className={`${styles.label} ${LABEL_CLASS[m[2]]}`}>{m[2]}</span>)
    else if (m[3]) {
      const s = sources.find((x) => x.n === Number(m![3]))
      out.push(
        s ? (
          <a
            key={`${key}c${i++}`}
            href={`#src-${msgId}-${s.n}`}
            className={styles.cite}
            title={s.title}
            // scroll in place: a plain #hash would be read as a route when the site runs from disk (HashRouter)
            onClick={(e) => {
              e.preventDefault()
              const el = document.getElementById(`src-${msgId}-${s.n}`)
              el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
              el?.classList.add(styles.flash)
              setTimeout(() => el?.classList.remove(styles.flash), 1600)
            }}
          >
            {s.n}
          </a>
        ) : null,
      )
    } else if (m[4])
      out.push(
        <Link key={`${key}m${i++}`} to={m[4]} className={styles.ref}>
          {' '}
          view
        </Link>,
      )
    last = re.lastIndex
  }
  if (last < text.length) out.push(<Fragment key={`${key}t${i++}`}>{text.slice(last)}</Fragment>)
  return out
}

/** An Fabrifind reply: paragraphs and bullet lists, then its sources. */
export function AnswerBody({ msg }: { msg: AskMessage }) {
  const sources = msg.sources ?? []
  const blocks: ReactNode[] = []
  let list: string[] = []
  const flush = (k: number) => {
    if (!list.length) return
    blocks.push(
      <ul key={`ul${k}`} className={styles.points}>
        {list.map((li, j) => (
          <li key={j}>{inline(li, msg.id, sources, `li${k}-${j}`)}</li>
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
      if (line.trim()) blocks.push(<p key={`p${k}`}>{inline(line, msg.id, sources, `p${k}`)}</p>)
    }
  })
  flush(-1)

  return (
    <>
      <div className={styles.answer}>{blocks}</div>
      {sources.length > 0 && (
        <div className={styles.sources}>
          <p className={styles.sourcesHead}>Sources</p>
          <ol>
            {sources.map((s) => (
              <li key={s.n} id={`src-${msg.id}-${s.n}`}>
                <span className={styles.srcN}>{s.n}</span>
                <span>
                  <span className={`${styles.kind} ${styles[`kind_${s.kind}`]}`}>{KIND[s.kind]}</span>{' '}
                  <span className={styles.publisher}>{s.publisher}</span>
                  {s.date && <span className={styles.date}> · {s.date.slice(0, 10)}</span>}
                  {s.status && <span className={styles.date}> · Fabrifind status: {s.status}</span>}
                  <br />
                  {isInternal(s.url) ? (
                    <Link to={s.url} className={styles.srcTitle}>
                      {s.title}
                    </Link>
                  ) : (
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className={styles.srcTitle}>
                      {s.title}
                    </a>
                  )}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </>
  )
}
