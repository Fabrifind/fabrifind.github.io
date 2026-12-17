import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useMe, signOut, type Me } from '../community/me'
import { useCommunity } from '../community/CommunityContext'
import { useSaved, type Tracked } from '../saved/SavedContext'
import { LAST, dayWord, trackAt, useNow } from '../saved/tracking'
import { useProjects } from '../projects/ProjectsContext'
import type { Chapter } from '../projects/store'
import { byId } from '../data/materials'
import { DEMO_PROFILE } from '../data/demoUser'
import { useWelcome } from '../welcome/WelcomeContext'
import { CARE_OPTIONS, MAX_CARES, QTY_OPTIONS, getTag, saveTag, useTag, type Care, type Qty } from '../welcome/tag'
import { VIEWS, chooseView, useViewLabel } from '../components/Header/ViewSwitch'
import { FabricSwatch } from '../components/FabricSwatch/FabricSwatch'
import { CheckIcon } from '../components/icons/icons'
import { NOTIFY_OPTIONS, clearDemoData, setNotify, takeToast, useRecent, useNotify } from '../profile/store'
import { Avatar, Dialog } from '../profile/Parts'
import { EditProfile } from '../profile/EditProfile'
import styles from './Profile.module.css'

type Tab = 'activity' | 'preferences' | 'settings'
const TABS: { id: Tab; label: string }[] = [
  { id: 'activity', label: 'Activity' },
  { id: 'preferences', label: 'Preferences' },
  { id: 'settings', label: 'Settings' },
]
const isTab = (v: string | null): v is Tab => TABS.some((t) => t.id === v)

const day = (ms: number | string) =>
  new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** "Fashion design student · NIFT · Mumbai" */
function roleLine(me: Me) {
  const who = me.role === 'student' ? `${DEMO_PROFILE.discipline} student` : me.role === 'designer' ? 'Designer' : 'Brand'
  return [who, me.org, me.city].filter((x) => x.trim()).join(' · ')
}

/** /profile: the profile card on the left; Activity, Preferences and Settings on the right. */
export function Profile() {
  const me = useMe()
  const [params, setParams] = useSearchParams()
  const tab: Tab = isTab(params.get('tab')) ? (params.get('tab') as Tab) : 'activity'
  const { toast } = useProjects()
  const [editing, setEditing] = useState(false)
  const tabsId = useId()
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])

  // "Demo data cleared", left for after the reload
  useEffect(() => {
    const t = takeToast()
    if (t) toast({ text: t })
  }, [toast])

  if (!me) return null

  const choose = (t: Tab, focus = false) => {
    setParams(t === 'activity' ? {} : { tab: t }, { replace: true })
    if (focus) tabRefs.current[TABS.findIndex((x) => x.id === t)]?.focus()
  }

  const onTabKey = (e: KeyboardEvent, i: number) => {
    const n = TABS.length
    const next =
      e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1
    if (next < 0) return
    e.preventDefault()
    choose(TABS[next].id, true)
  }

  return (
    <div className={styles.page}>
      <aside className={styles.side} aria-label="Your profile">
        <ProfileCard me={me} onEdit={() => setEditing(true)} />
      </aside>

      <div className={styles.main}>
        <h1 className={styles.title}>
          Your <span className={styles.serif}>studio.</span>
        </h1>

        <div className={styles.tabs} role="tablist" aria-label="Profile sections">
          {TABS.map((t, i) => (
            <button
              key={t.id}
              ref={(el) => (tabRefs.current[i] = el)}
              type="button"
              role="tab"
              id={`${tabsId}-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`${tabsId}-panel`}
              tabIndex={tab === t.id ? 0 : -1}
              className={styles.tab}
              onClick={() => choose(t.id)}
              onKeyDown={(e) => onTabKey(e, i)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div id={`${tabsId}-panel`} role="tabpanel" aria-labelledby={`${tabsId}-${tab}`} className={styles.panel}>
          {tab === 'activity' && <Activity />}
          {tab === 'preferences' && <Preferences />}
          {tab === 'settings' && <Settings />}
        </div>
      </div>

      {editing && (
        <EditProfile
          me={me}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false)
            toast({ text: 'Profile updated' })
          }}
        />
      )}
    </div>
  )
}

/* ─────────────────────────── profile card ─────────────────────────── */

function ProfileCard({ me, onEdit }: { me: Me; onEdit: () => void }) {
  const { chapters } = useProjects()
  const { wishlist, sent } = useSaved()
  const { myPosts } = useCommunity()
  const stats = [
    { n: chapters.length, label: chapters.length === 1 ? 'Project' : 'Projects', to: '/projects' },
    { n: wishlist.length, label: 'Wishlist', to: '/wishlist' },
    { n: sent.reduce((s, r) => s + r.items.length, 0), label: 'Samples', to: '/sample-bag' },
    { n: myPosts.length, label: myPosts.length === 1 ? 'Post' : 'Posts', to: '/community' },
  ]
  let site = ''
  try {
    site = me.portfolio ? new URL(me.portfolio).host.replace(/^www\./, '') + new URL(me.portfolio).pathname.replace(/\/$/, '') : ''
  } catch {
    site = me.portfolio
  }

  return (
    // hung like the welcome swatch tag: a pin, a thread, notched corners and a punched hole
    <div className={styles.hang}>
      <span className={styles.pin} aria-hidden="true" />
      <span className={styles.thread} aria-hidden="true" />
      <div className={styles.card}>
      <p className={styles.tagKicker}>Fabrifind · Studio tag</p>
      <Avatar me={me} size={120} />
      <h2 className={styles.name}>{me.name}</h2>
      <p className={styles.line}>{roleLine(me)}</p>
      {me.bio && <p className={styles.bio}>{me.bio}</p>}
      {me.portfolio && (
        <a className={styles.link} href={me.portfolio} target="_blank" rel="noopener noreferrer">
          {site}
          <ExternalIcon />
          <span className="visually-hidden">(opens in a new tab)</span>
        </a>
      )}
      <ul className={styles.stats}>
        {stats.map((s) => (
          <li key={s.to}>
            <Link to={s.to} className={styles.stat}>
              <span className={styles.statN}>{s.n}</span>
              <span className={styles.statLabel}>{s.label}</span>
            </Link>
          </li>
        ))}
      </ul>
      <button type="button" className={styles.outline} onClick={onEdit}>
        Edit profile
      </button>
      </div>
    </div>
  )
}

const ExternalIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
  </svg>
)

/* ─────────────────────────── activity ─────────────────────────── */

function Section({ title, seeAll, children }: { title: string; seeAll?: string; children: ReactNode }) {
  const id = useId()
  return (
    <section className={styles.section} aria-labelledby={id}>
      <div className={styles.sectionHead}>
        <h2 id={id} className={styles.sectionTitle}>
          {title}
        </h2>
        {seeAll && (
          <Link to={seeAll} className={styles.seeAll}>
            See all <span aria-hidden="true">→</span>
            <span className="visually-hidden"> {title.toLowerCase()}</span>
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}

function Empty({ text, action }: { text: string; action: ReactNode }) {
  return (
    <div className={styles.empty}>
      <p>{text}</p>
      {action}
    </div>
  )
}

const touched = (c: Chapter) => Math.max(new Date(c.createdAt).getTime(), ...c.items.map((i) => new Date(i.savedAt).getTime()))

function Activity() {
  const { chapters, openChapter, openSave } = useProjects()
  const { myPosts, myReplies, posts, replyCount, usefulCount } = useCommunity()
  const { sent } = useSaved()
  const recent = useRecent()
  const navigate = useNavigate()

  const projects = [...chapters].sort((a, b) => touched(b) - touched(a)).slice(0, 3)

  const community = [
    ...myPosts.map((p) => ({
      id: p.id,
      postId: p.id,
      title: p.title,
      at: p.at,
      kind: 'Post',
      count: plural(replyCount(p.id), 'reply', 'replies'),
    })),
    ...myReplies.map((r) => ({
      id: r.id,
      postId: r.postId,
      title: posts.find((p) => p.id === r.postId)?.title ?? 'A community post',
      at: r.at,
      kind: 'Reply',
      count: `${usefulCount(r)} found useful`,
    })),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, 3)

  const samples = [...sent]
    .sort((a, b) => b.sentAt.localeCompare(a.sentAt))
    .flatMap((r) => r.items.map((it, i) => ({ key: `${r.id}-${i}`, req: r, item: it })))
    .slice(0, 4)

  const viewed = recent.filter((id) => byId(id)).slice(0, 6)

  return (
    <div className={styles.activity}>
      <Section title="Projects" seeAll={chapters.length ? '/projects' : undefined}>
        {projects.length ? (
          <ul className={styles.projects}>
            {projects.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className={styles.project}
                  onClick={() => {
                    openChapter(c.id)
                    navigate('/projects')
                  }}
                >
                  <span className={styles.cover} data-cover={c.cover} aria-hidden="true">
                    <span className={styles.coverNo}>Chapter {c.number}</span>
                  </span>
                  <span className={styles.projectName}>{c.name}</span>
                  <span className={styles.projectMeta}>
                    {plural(c.items.length, 'piece')} · {day(touched(c))}
                  </span>
                </button>
              </li>
            ))}
            <li>
              <button type="button" className={`${styles.project} ${styles.newProject}`} onClick={() => openSave({ kind: 'new-chapter' })}>
                <span className={styles.plus} aria-hidden="true">
                  +
                </span>
                <span className={styles.projectName}>New project</span>
              </button>
            </li>
          </ul>
        ) : (
          <Empty
            text="No projects yet"
            action={
              <button type="button" className={styles.textLink} onClick={() => openSave({ kind: 'new-chapter' })}>
                Start a project
              </button>
            }
          />
        )}
      </Section>

      <Section title="Community" seeAll={community.length ? '/community' : undefined}>
        {community.length ? (
          <ul className={styles.list}>
            {community.map((c) => (
              <li key={c.id}>
                <Link to={`/community/post/${c.postId}`} className={styles.row}>
                  <span className={styles.rowMain}>
                    <span className={styles.rowKind}>{c.kind}</span>
                    <span className={styles.rowTitle}>{c.kind === 'Reply' ? `Re: ${c.title}` : c.title}</span>
                  </span>
                  <span className={styles.rowMeta}>
                    {day(c.at)} · {c.count}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Empty text="No posts yet" action={<Link to="/community" className={styles.textLink}>Ask the community</Link>} />
        )}
      </Section>

      <Section title="Samples" seeAll={samples.length ? '/sample-bag' : undefined}>
        {samples.length ? (
          <ul className={styles.list}>
            {samples.map(({ key, req, item }) => {
              const m = byId(item.materialId)
              return (
                <li key={key}>
                  <Link to="/sample-bag" className={styles.row}>
                    <span className={styles.rowMain}>
                      <span className={styles.rowTitle}>{m?.name ?? item.materialId}</span>
                      <span className={styles.rowSub}>
                        {item.seller} · requested {day(req.sentAt)}
                      </span>
                    </span>
                    <Status req={req} />
                  </Link>
                </li>
              )
            })}
          </ul>
        ) : (
          <Empty text="No sample requests yet" action={<Link to="/library" className={styles.textLink}>Find a fabric to sample</Link>} />
        )}
      </Section>

      <Section title="Recently viewed" seeAll={viewed.length ? '/library' : undefined}>
        {viewed.length ? (
          <ul className={styles.viewed}>
            {viewed.map((id) => {
              const m = byId(id)!
              return (
                <li key={id}>
                  <Link to={`/material/${id}`} className={styles.mini}>
                    <FabricSwatch id={id} className={styles.miniSwatch} />
                    <span className={styles.miniName}>{m.name}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        ) : (
          <Empty text="Nothing viewed yet" action={<Link to="/library" className={styles.textLink}>Browse the library</Link>} />
        )}
      </Section>
    </div>
  )
}

/** The same step as the sample bag and tracking cards, with the expected day while it's on its way. */
function Status({ req }: { req: Tracked }) {
  const now = useNow(5000)
  const t = trackAt(req.track, now)
  const kind = t.index === LAST ? 'delivered' : t.index >= 3 ? 'shipped' : 'requested'
  return (
    <span className={styles.status} data-status={kind} title={t.delivered ? undefined : `Expected ${dayWord(t.expected, now)} (estimated)`}>
      {t.step.label}
    </span>
  )
}

/* ─────────────────────────── preferences ─────────────────────────── */

/** A small "Saved" that shows for two seconds after a change. */
function useSavedFlash() {
  const [at, setAt] = useState<string | null>(null)
  const timer = useRef<number>()
  useEffect(() => () => clearTimeout(timer.current), [])
  const flash = (where: string) => {
    setAt(where)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setAt(null), 2000)
  }
  const badge = (where: string) => (
    <span className={styles.saved} aria-live="polite">
      {at === where && (
        <>
          <CheckIcon size={14} /> Saved
        </>
      )}
    </span>
  )
  return { flash, badge }
}

function Preferences() {
  const tag = useTag()
  const { view } = useViewLabel()
  const { openTag } = useWelcome()
  const { flash, badge } = useSavedFlash()
  const id = useId()

  const setCares = (c: Care, on: boolean) => {
    const t = getTag()
    const cares = on ? [...t.cares, c].slice(0, MAX_CARES) : t.cares.filter((x) => x !== c)
    saveTag({ ...t, cares, done: true, skipped: false })
    flash('cares')
  }
  const setQty = (q: Qty) => {
    saveTag({ ...getTag(), qty: q, done: true, skipped: false })
    flash('qty')
  }

  return (
    <div className={styles.prefs}>
      <fieldset className={styles.group}>
        <legend className={styles.groupTitle}>
          Viewing as {badge('view')}
        </legend>
        <p className={styles.groupNote}>Changes what results, prices and quantities show first. The same switch sits under your picture in the header.</p>
        <div className={styles.options}>
          {VIEWS.map((v) => (
            <label key={v.value} className={styles.option}>
              <input
                type="radio"
                name={`${id}-view`}
                checked={view === v.value}
                onChange={() => {
                  chooseView(v.value)
                  flash('view')
                }}
              />
              <span>
                <span className={styles.optionTitle}>{v.title}</span>
                <span className={styles.optionNote}>{v.note}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.groupTitle}>
          What matters most {badge('cares')}
        </legend>
        <p className={styles.groupNote}>Pick up to {MAX_CARES}. Results are sorted with these in mind.</p>
        <div className={styles.options}>
          {CARE_OPTIONS.map((o) => {
            const on = tag.cares.includes(o.value)
            const full = !on && tag.cares.length >= MAX_CARES
            return (
              <label key={o.value} className={`${styles.option} ${full ? styles.optionOff : ''}`}>
                <input type="checkbox" checked={on} disabled={full} onChange={(e) => setCares(o.value, e.target.checked)} />
                <span>
                  <span className={styles.optionTitle}>{o.title}</span>
                  <span className={styles.optionNote}>{o.note}</span>
                </span>
              </label>
            )
          })}
        </div>
        <p className={styles.groupNote} aria-live="polite">
          {tag.cares.length} of {MAX_CARES} chosen
        </p>
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.groupTitle}>
          How much fabric you usually need {badge('qty')}
        </legend>
        <div className={`${styles.options} ${styles.options2}`}>
          {QTY_OPTIONS.map((o) => (
            <label key={o.value} className={styles.option}>
              <input type="radio" name={`${id}-qty`} checked={tag.qty === o.value} onChange={() => setQty(o.value)} />
              <span>
                <span className={styles.optionTitle}>{o.title}</span>
                <span className={styles.optionNote}>{o.note}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <button type="button" className={styles.textLink} onClick={() => openTag(1)}>
        Answer the welcome questions again
      </button>
    </div>
  )
}

/* ─────────────────────────── settings ─────────────────────────── */

function Settings() {
  const notify = useNotify()
  const { toast } = useProjects()
  const { flash, badge } = useSavedFlash()
  const [confirm, setConfirm] = useState(false)
  const id = useId()

  return (
    <div className={styles.prefs}>
      <section className={styles.group} aria-labelledby={`${id}-notify`}>
        <h2 id={`${id}-notify`} className={styles.groupTitle}>
          Notifications {badge('notify')}
        </h2>
        <p className={styles.groupNote}>Settings only for now: this prototype never sends emails.</p>
        <ul className={styles.toggles}>
          {NOTIFY_OPTIONS.map((o) => (
            <li key={o.key}>
              <button
                type="button"
                role="switch"
                aria-checked={notify[o.key]}
                className={styles.toggleRow}
                onClick={() => {
                  setNotify(o.key, !notify[o.key])
                  flash('notify')
                }}
              >
                <span className={styles.toggleLabel}>{o.label}</span>
                <span className={styles.switch} aria-hidden="true">
                  <span className={styles.knob} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.group} aria-labelledby={`${id}-account`}>
        <h2 id={`${id}-account`} className={styles.groupTitle}>
          Account
        </h2>
        <label className={styles.fieldLabel} htmlFor={`${id}-email`}>
          Email
        </label>
        <input id={`${id}-email`} className={styles.readOnly} value={DEMO_PROFILE.email} readOnly aria-describedby={`${id}-email-note`} />
        <p id={`${id}-email-note`} className={styles.groupNote}>
          An example address: it can’t be changed in the demo.
        </p>

        <div className={styles.accountRow}>
          <div>
            <p className={styles.accountTitle}>Clear demo data</p>
            <p className={styles.groupNote}>Removes the example wishlist, projects, samples and notes. They come back fresh on your next visit.</p>
          </div>
          <button type="button" className={styles.outline} onClick={() => setConfirm(true)}>
            Clear demo data
          </button>
        </div>

        <div className={styles.accountRow}>
          <div>
            <p className={styles.accountTitle}>Sign out</p>
            <p className={styles.groupNote}>Browse as a guest. Nothing is deleted.</p>
          </div>
          <button
            type="button"
            className={styles.outline}
            onClick={() => {
              signOut()
              window.scrollTo(0, 0)
              toast({ text: 'Signed out' })
            }}
          >
            Sign out
          </button>
        </div>
      </section>

      {confirm && (
        <Dialog labelledBy={`${id}-confirm`} onClose={() => setConfirm(false)} size="small">
          <div className={styles.confirm}>
            <h2 id={`${id}-confirm`} className={styles.confirmTitle}>
              Clear demo data?
            </h2>
            <p className={styles.confirmText}>
              This removes your example wishlist, projects, samples and notes. You can’t undo this.
            </p>
            <div className={styles.confirmBtns}>
              <button type="button" className={styles.outline} data-autofocus onClick={() => setConfirm(false)}>
                Cancel
              </button>
              <button type="button" className={styles.solid} onClick={clearDemoData}>
                Clear demo data
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  )
}
