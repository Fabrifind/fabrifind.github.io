import { useId, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCommunity } from './CommunityContext'
import { FORMATS, LANGUAGES, MENTORS, TOPICS, personById, type Format, type Mentor, type MentorTopic } from './seed'
import { useCommunityUI } from './ui'
import { Avatar } from './components/Bits'
import { Modal } from './components/Modal'
import ui from './components/ui.module.css'
import form from './components/Form.module.css'
import connect from './Connect.module.css'
import styles from './Mentors.module.css'

const formatLong = (f: Format) => FORMATS.find((x) => x.id === f)?.long ?? f
const FORMAT_PHRASE: Record<Format, string> = { video: 'a 30-minute video call', chat: 'a chat', written: 'a written review' }

/** The paper request card: topic, what you need, a format, and 2–3 times. */
function RequestModal({ mentor, onClose }: { mentor: Mentor; onClose: () => void }) {
  const id = useId()
  const c = useCommunity()
  const p = personById(mentor.personId)!
  const [topic, setTopic] = useState('')
  const [need, setNeed] = useState('')
  const [format, setFormat] = useState<Format>(mentor.formats[0])
  const [times, setTimes] = useState('')
  const [tried, setTried] = useState(false)
  const [sent, setSent] = useState(false)

  const errors = { topic: !topic.trim(), need: !need.trim(), times: !times.trim() }

  return (
    <Modal labelledBy={`${id}-t`} onClose={onClose}>
      {sent ? (
        <div className={styles.sent} role="status">
          <h2 id={`${id}-t`} className={form.title}>
            Request sent
          </h2>
          <p>
            to {p.name}, for {FORMAT_PHRASE[format]}.
            <br />
            You’ll get a reply in Messages when they accept or suggest another time.
          </p>
          <div className={form.actions}>
            <Link className={ui.line} to={`/chat?person=${encodeURIComponent(p.id)}`}>
              open Messages
            </Link>
            <button type="button" className={ui.ink} onClick={onClose} autoFocus>
              done
            </button>
          </div>
        </div>
      ) : (
        <form
          className={form.form}
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            setTried(true)
            if (Object.values(errors).some(Boolean)) {
              const first = errors.topic ? 'topic' : errors.need ? 'need' : 'times'
              document.getElementById(`${id}-${first}`)?.focus()
              return
            }
            c.sendRequest({ mentorId: p.id, topic: topic.trim(), need: need.trim(), format, times: times.trim() })
            c.announce(`Request sent to ${p.name}. You’ll get a reply in Messages.`)
            setSent(true)
          }}
        >
          <div>
            <h2 id={`${id}-t`} className={form.title}>
              Request a session
            </h2>
            <p className={styles.with}>with {p.name}</p>
          </div>

          <div>
            <label className={ui.label} htmlFor={`${id}-topic`}>
              Topic
            </label>
            <input
              id={`${id}-topic`}
              className={ui.field}
              value={topic}
              maxLength={120}
              placeholder={mentor.tags[0]}
              aria-invalid={tried && errors.topic}
              onChange={(e) => setTopic(e.target.value)}
            />
            {tried && errors.topic && <p className={ui.error}>Add a topic</p>}
          </div>

          <div>
            <label className={ui.label} htmlFor={`${id}-need`}>
              What do you need help with?
            </label>
            <textarea
              id={`${id}-need`}
              className={ui.field}
              rows={3}
              value={need}
              maxLength={1500}
              placeholder="A few lines about your project and where you’re stuck."
              aria-invalid={tried && errors.need}
              onChange={(e) => setNeed(e.target.value)}
            />
            {tried && errors.need && <p className={ui.error}>Tell them a little about it</p>}
          </div>

          <div>
            <span className={ui.label} id={`${id}-f`}>
              Format
            </span>
            <div className={form.chips} role="radiogroup" aria-labelledby={`${id}-f`}>
              {FORMATS.map((f) => {
                const offered = mentor.formats.includes(f.id)
                return (
                  <button
                    key={f.id}
                    type="button"
                    role="radio"
                    aria-checked={format === f.id}
                    disabled={!offered}
                    title={offered ? undefined : `${p.name} doesn’t offer this`}
                    className={`${ui.chip} ${styles.mono}`}
                    onClick={() => setFormat(f.id)}
                  >
                    {f.long}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label className={ui.label} htmlFor={`${id}-times`}>
              Suggest 2–3 times
            </label>
            <input
              id={`${id}-times`}
              className={ui.field}
              value={times}
              maxLength={200}
              placeholder="Tue 5 pm · Wed 11 am · Fri 4 pm"
              aria-invalid={tried && errors.times}
              aria-describedby={`${id}-times-hint`}
              onChange={(e) => setTimes(e.target.value)}
            />
            {tried && errors.times ? (
              <p className={ui.error}>Suggest at least one time</p>
            ) : (
              <p className={ui.hint} id={`${id}-times-hint`}>
                Their next opening: {mentor.next}. Sessions are free.
              </p>
            )}
          </div>

          <div className={form.actions}>
            <button type="button" className={ui.line} onClick={onClose}>
              cancel
            </button>
            <button type="submit" className={ui.ink}>
              send request
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}

type Filter<T extends string> = T | 'all'

function FilterRow<T extends string>({ label, all, options, value, onChange }: { label: string; all: string; options: { id: T; label: string }[]; value: Filter<T>; onChange: (v: Filter<T>) => void }) {
  const id = useId()
  return (
    <div className={styles.row}>
      <span className={styles.rowLabel} id={id}>
        {label}
      </span>
      <div className={connect.chips} role="group" aria-labelledby={id}>
        <button type="button" className={connect.filter} aria-pressed={value === 'all'} onClick={() => onChange('all')}>
          {all}
        </button>
        {options.map((o) => (
          <button key={o.id} type="button" className={connect.filter} aria-pressed={value === o.id} onClick={() => onChange(o.id)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

/** A small dropdown that shows its choice: "Format: any". */
function FilterSelect<T extends string>({ label, all, options, value, onChange }: { label: string; all: string; options: { id: T; label: string }[]; value: Filter<T>; onChange: (v: Filter<T>) => void }) {
  return (
    <label className={styles.select}>
      <span>{label}:</span>
      <select value={value} onChange={(e) => onChange(e.target.value as Filter<T>)}>
        <option value="all">{all}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}

/** Mentors: free sessions with people who have done it before. */
export function Mentors() {
  const c = useCommunity()
  const cui = useCommunityUI()
  const [topic, setTopic] = useState<Filter<MentorTopic>>('all')
  const [format, setFormat] = useState<Filter<Format>>('all')
  const [lang, setLang] = useState<Filter<string>>('all')
  const [requesting, setRequesting] = useState<Mentor | null>(null)

  const list = useMemo(
    () =>
      MENTORS.filter((m) => topic === 'all' || m.topics.includes(topic))
        .filter((m) => format === 'all' || m.formats.includes(format))
        .filter((m) => lang === 'all' || m.languages.includes(lang)),
    [topic, format, lang],
  )

  return (
    <div className={styles.mentors}>
      <p className={styles.intro}>Book a free session with someone who has done it before. Pick a topic and a format that works for you.</p>

      {c.requests.length > 0 && (
        <section className={styles.yours} aria-labelledby="your-requests">
          <h2 id="your-requests" className={ui.label}>
            Your requests
          </h2>
          <ul>
            {c.requests.map((r) => {
              const p = personById(r.mentorId)
              return (
                <li key={r.id}>
                  <span>
                    <strong>{p?.name}</strong> · {r.topic} · {formatLong(r.format)}
                  </span>
                  <span className={styles.status}>requested</span>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <div className={styles.filters}>
        <FilterRow label="Topic" all="all" options={TOPICS} value={topic} onChange={setTopic} />
        <div className={styles.selects}>
          <FilterSelect label="Format" all="any" options={FORMATS.map((f) => ({ id: f.id, label: f.label }))} value={format} onChange={setFormat} />
          <FilterSelect label="Language" all="any" options={LANGUAGES.map((l) => ({ id: l, label: l }))} value={lang} onChange={setLang} />
        </div>
      </div>

      <p className="visually-hidden" aria-live="polite">
        {list.length} {list.length === 1 ? 'mentor' : 'mentors'}
      </p>

      {list.length === 0 ? (
        <p className={styles.empty}>No mentor matches all of those yet. Try “any” on one of the rows.</p>
      ) : (
        <ul className={styles.list}>
          {list.map((m) => {
            const p = personById(m.personId)!
            const asked = c.requests.some((r) => r.mentorId === p.id)
            return (
              <li key={m.personId} className={styles.card}>
                <div className={styles.left}>
                  <div className={styles.top}>
                    <Avatar name={p.name} tint="sage" size="md" />
                    <div>
                      <h2 className={styles.name}>
                        <button type="button" onClick={() => cui.openProfile(p.id)}>
                          {p.name}
                        </button>
                      </h2>
                      <p className={styles.role}>
                        {p.title} · {p.city}
                      </p>
                    </div>
                  </div>
                  <ul className={styles.tags} aria-label="Topics">
                    {m.tags.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                  <p className={styles.langs}>
                    <span className="visually-hidden">Formats: </span>
                    {m.formats.map(formatLong).join(' · ')}
                    <span aria-hidden="true"> · </span>
                    <span className="visually-hidden">. Languages: </span>
                    {m.languages.join(' · ')}
                  </p>
                </div>
                <div className={styles.right}>
                  <p className={styles.next}>
                    <span className="visually-hidden">Next available </span>
                    <span aria-hidden="true" className={styles.nextLabel}>
                      next:{' '}
                    </span>
                    {m.next}
                  </p>
                  <button type="button" className={ui.ink} onClick={() => cui.requireMe(() => setRequesting(m))}>
                    request a session
                  </button>
                  {asked && <span className={styles.status}>request sent</span>}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {requesting && <RequestModal mentor={requesting} onClose={() => setRequesting(null)} />}
    </div>
  )
}
