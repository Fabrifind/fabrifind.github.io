import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useReducedMotion } from 'framer-motion'
import { heroPhotoUrl } from '../fabric/texture'
import { EvidenceStamp } from '../components/EvidenceStamp/EvidenceStamp'
import { TryOnPreview } from '../components/Header/Previews'
import { Mark, WordmarkImage } from '../components/Brand/Logo'
import type { EvidenceStatus } from '../data/materials'
import styles from './About.module.css'

/**
 * PLACEHOLDER: replace with the real address that should receive messages.
 * The form opens the visitor's email app with this as the "To" address.
 */
const CONTACT_EMAIL = '[CONTACT EMAIL]'

/** "Good design starts with" / "the right fabric.": sans first line, burgundy Bodoni italic second. */
function Heading({ id, lead, accent, as: Tag = 'h2' }: { id: string; lead: string; accent: string; as?: 'h1' | 'h2' }) {
  return (
    <Tag id={id} className={Tag === 'h1' ? styles.title : styles.heading}>
      <span className={styles.lead}>{lead}</span> <em className={styles.serif}>{accent}</em>
    </Tag>
  )
}

/* ───────── thin line icons for "The problem" and the source cards ───────── */

const Line = ({ children }: { children: ReactNode }) => (
  <svg
    width="36"
    height="36"
    viewBox="0 0 36 36"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.3"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
)

const ScatteredIcon = () => (
  <Line>
    <rect x="4" y="6" width="11" height="8" rx="1.5" transform="rotate(-8 9.5 10)" />
    <rect x="20" y="4" width="11" height="8" rx="1.5" transform="rotate(7 25.5 8)" />
    <rect x="6" y="22" width="11" height="8" rx="1.5" transform="rotate(5 11.5 26)" />
    <rect x="21" y="21" width="10" height="9" rx="1.5" transform="rotate(-6 26 25.5)" />
  </Line>
)

const ClaimIcon = () => (
  <Line>
    <circle cx="15" cy="15" r="9" />
    <path d="M21.6 21.6 31 31" />
    <path d="M12.4 12.6a2.7 2.7 0 1 1 3.8 2.4c-.8.4-1.2.9-1.2 1.8" />
    <path d="M15 19.6v.1" />
  </Line>
)

const SmallCutIcon = () => (
  <Line>
    <circle cx="8" cy="10" r="3.4" />
    <circle cx="8" cy="26" r="3.4" />
    <path d="M10.8 12 29 24M10.8 24 29 12" />
    <path d="M20 30h12" strokeDasharray="2 2.4" />
  </Line>
)

const LibraryIcon = () => (
  <Line>
    <rect x="5" y="7" width="10" height="13" rx="1" transform="rotate(-7 10 13.5)" />
    <rect x="13" y="6" width="10" height="13" rx="1" />
    <rect x="21" y="7" width="10" height="13" rx="1" transform="rotate(7 26 13.5)" />
    <path d="M6 28h24" />
  </Line>
)

const CuratedIcon = () => (
  <Line>
    <path d="M9 5h13l5 5v21H9Z" />
    <path d="M22 5v5h5" />
    <path d="M13 16h10M13 20h10M13 24h6" />
  </Line>
)

const WebIcon = () => (
  <Line>
    <circle cx="18" cy="18" r="12" />
    <path d="M6 18h24" />
    <path d="M18 6c3.4 3.4 5 7.4 5 12s-1.6 8.6-5 12c-3.4-3.4-5-7.4-5-12s1.6-8.6 5-12Z" />
  </Line>
)

/* ───────── content ───────── */

const PROBLEMS = [
  {
    icon: <ScatteredIcon />,
    title: 'Information is scattered',
    text: 'Fibre details, certifications and prices sit across mills, sellers and reports, rarely in one place.',
  },
  {
    icon: <ClaimIcon />,
    title: 'Claims are hard to check',
    text: 'Sustainable sounds good, but most listings don’t show where a claim comes from.',
  },
  {
    icon: <SmallCutIcon />,
    title: 'Small orders get left out',
    text: 'Students and small brands need small cuts, but most sourcing is built for bulk.',
  },
]

const SOURCES = [
  {
    icon: <LibraryIcon />,
    title: 'Our material library',
    text: 'Details we’ve collected and reviewed for each material.',
  },
  {
    icon: <CuratedIcon />,
    title: 'Curated sources',
    text: 'Certifications, studies, mill and seller information we’ve selected.',
  },
  {
    icon: <WebIcon />,
    title: 'The web',
    text: 'Used only when needed, always labelled and dated.',
  },
]

/** The five stamps used on swatch cards, in plain words. */
const STAMPS: { status: EvidenceStatus; text: string }[] = [
  { status: 'Verified', text: 'Confirmed by an independent body, a certifier or an official record.' },
  { status: 'Research-based', text: 'Backed by a published study or a research institute.' },
  { status: 'Reported', text: 'Covered in news reporting, but not independently confirmed.' },
  { status: 'Unverified', text: 'The brand, mill or seller’s own claim, not yet checked by anyone else.' },
  { status: 'To check', text: 'Worth confirming yourself when the swatch arrives.' },
]

const HERO_PHOTOS = ['handloom-cotton', 'linen', 'eri-silk']
const TILT = [-5, 2.5, -2]

/** Scrolls to #facts, #contact and so on, both on arrival and on in-page links. */
function useHashScroll() {
  const { hash, key } = useLocation()
  const reduced = useReducedMotion()
  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0)
      return
    }
    const el = document.getElementById(decodeURIComponent(hash.slice(1)))
    if (!el) return
    const frame = requestAnimationFrame(() => el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }))
    return () => cancelAnimationFrame(frame)
  }, [hash, key, reduced])
}

function ContactForm() {
  const [sent, setSent] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const box = useRef<HTMLTextAreaElement>(null)

  // the message box starts at three lines and grows with what's written (it scrolls past its max height)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight + 2}px`
  }, [message, sent])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const subject = `Fabrifind: a message from ${name.trim()}`
    const body = `${message.trim()}\n\n${name.trim()}\n${email.trim()}`
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    setSent(true)
  }

  if (sent) {
    return (
      <div className={styles.thanks} role="status">
        <p className={styles.thanksTitle}>
          Thank you, <em className={styles.serif}>{name.trim() || 'friend'}.</em>
        </p>
        <p className={styles.thanksText}>
          Your email app should have opened with your message ready. Press send there and it’ll reach us.
        </p>
        <button
          type="button"
          className={styles.textButton}
          onClick={() => {
            setSent(false)
            setMessage('')
          }}
        >
          Write another message
        </button>
      </div>
    )
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <div className={styles.row}>
        <div className={styles.field}>
          <label htmlFor="contact-name">Name</label>
          <input
            id="contact-name"
            name="name"
            autoComplete="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="contact-email">Email</label>
          <input
            id="contact-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
      </div>
      <div className={styles.field}>
        <label htmlFor="contact-message">Message</label>
        <textarea
          id="contact-message"
          ref={box}
          name="message"
          rows={3}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </div>
      <button type="submit" className={styles.send}>
        Send message
      </button>
    </form>
  )
}

/** /about: what Fabrifind is, why it exists, how facts are checked, and how to get in touch. */
export function About() {
  useHashScroll()

  return (
    <div className={styles.page}>
      {/* 1. Hero */}
      <section id="top" className={`${styles.section} ${styles.hero}`} aria-labelledby="about-title">
        <p className={styles.label}>About Fabrifind</p>
        <Heading as="h1" id="about-title" lead="Good design starts with" accent="the right fabric." />
        <p className={styles.intro}>
          Fabrifind connects what a material really is with what you’re designing, so you can choose with confidence.
        </p>
        <div className={styles.polaroids} aria-hidden="true">
          {HERO_PHOTOS.map((id, i) => (
            <figure key={id} className={styles.polaroid} style={{ rotate: `${TILT[i]}deg` }}>
              <img src={heroPhotoUrl(id)} alt="" draggable={false} />
            </figure>
          ))}
        </div>
      </section>

      {/* 2. The problem */}
      <section id="problem" className={styles.section} aria-labelledby="problem-title">
        <Heading id="problem-title" lead="Choosing fabric shouldn’t feel like" accent="guesswork." />
        <ul className={styles.points}>
          {PROBLEMS.map((p) => (
            <li key={p.title} className={styles.point}>
              <span className={styles.icon}>{p.icon}</span>
              <h3 className={styles.pointTitle}>{p.title}</h3>
              <p className={styles.pointText}>{p.text}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* 3. What Fabrifind does */}
      <section id="what" className={styles.section} aria-labelledby="what-title">
        <Heading id="what-title" lead="One place to find, check and" accent="decide." />
        <ul className={styles.features}>
          <li className={styles.feature}>
            <div className={styles.visual} aria-hidden="true">
              <span className={styles.miniSwatch}>
                <img src={heroPhotoUrl('tencel')} alt="" draggable={false} />
              </span>
            </div>
            <h3 className={styles.featureTitle}>Find</h3>
            <p className={styles.featureText}>Describe your garment and get fabrics matched to it.</p>
            <Link to="/" state={{ focusSearch: true }} className={styles.more}>
              Start a search <span aria-hidden="true">→</span>
            </Link>
          </li>
          <li className={styles.feature}>
            <div className={styles.visual} aria-hidden="true">
              <EvidenceStamp status="Verified" size={64} title={false} />
            </div>
            <h3 className={styles.featureTitle}>Check</h3>
            <p className={styles.featureText}>Every fact shows its source, so you know what to trust.</p>
            <Link to="#facts" className={styles.more}>
              How we check <span aria-hidden="true">→</span>
            </Link>
          </li>
          <li className={styles.feature}>
            <div className={styles.visual} aria-hidden="true">
              <TryOnPreview />
            </div>
            <h3 className={styles.featureTitle}>Try</h3>
            <p className={styles.featureText}>See a fabric on a garment before you order a sample.</p>
            <Link to="/try-on" className={styles.more}>
              Try It On <span aria-hidden="true">→</span>
            </Link>
          </li>
          <li className={styles.feature}>
            <div className={styles.visual} aria-hidden="true">
              <span className={styles.bubbles}>
                <span className={styles.bubbleQ}>Is this linen certified?</span>
                <span className={styles.bubbleA}>
                  Yes, here’s the record <sup>1</sup>
                </span>
              </span>
            </div>
            <h3 className={styles.featureTitle}>Ask and share</h3>
            <p className={styles.featureText}>
              Ask Fabrifind anything, or learn from other designers in the Community.
            </p>
            <Link to="/community" className={styles.more}>
              Community <span aria-hidden="true">→</span>
            </Link>
          </li>
        </ul>
      </section>

      {/* 4. How we check our facts */}
      <section id="facts" className={styles.section} aria-labelledby="facts-title">
        <Heading id="facts-title" lead="How we check" accent="our facts." />
        <p className={styles.intro}>
          Every material fact on Fabrifind links to where it came from. When we’re not sure, we say so.
        </p>

        <h3 className={styles.subhead}>Where our facts come from</h3>
        <ul className={styles.sources}>
          {SOURCES.map((s) => (
            <li key={s.title} className={styles.source}>
              <span className={styles.icon}>{s.icon}</span>
              <h4 className={styles.pointTitle}>{s.title}</h4>
              <p className={styles.pointText}>{s.text}</p>
            </li>
          ))}
        </ul>

        <h3 className={styles.subhead}>What the stamps on swatch cards mean</h3>
        <ul className={styles.stamps}>
          {STAMPS.map((s) => (
            <li key={s.status} className={styles.stampRow}>
              <EvidenceStamp status={s.status} size={36} title={false} />
              <span>
                <strong className={styles.stampName}>{s.status}</strong>
                <span className={styles.stampText}>{s.text}</span>
              </span>
            </li>
          ))}
        </ul>

        <p className={styles.report}>
          Spotted something wrong? <Link to="#contact">Tell us</Link>
        </p>
      </section>

      {/* 5. Who's behind it */}
      <section id="who" className={styles.section} aria-labelledby="who-title">
        <Heading id="who-title" lead="Built with" accent="designers." />
        <p className={styles.intro}>
          Fabrifind started with conversations: sustainable fashion brands, small-batch makers and design students
          across India told us how they really choose fabric, and where it goes wrong. Everything here is shaped by
          what they shared.
        </p>
        {/* the stacked logo, as on the board: swirl above, name below */}
        <div className={styles.signature} role="img" aria-label="Fabrifind">
          <Mark className={styles.sigMark} />
          <WordmarkImage className={styles.sigWord} />
        </div>
      </section>

      {/* 6. Contact and feedback */}
      <section id="contact" className={`${styles.section} ${styles.contact}`} aria-labelledby="contact-title">
        <Heading id="contact-title" lead="Say" accent="hello." />
        <p className={styles.intro}>Questions, feedback or a material we should add? We’d love to hear from you.</p>
        <ContactForm />
      </section>
    </div>
  )
}
