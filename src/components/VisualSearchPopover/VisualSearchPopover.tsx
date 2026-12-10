import { useEffect, useRef, useState, type DragEvent } from 'react'
import { motion } from 'framer-motion'
import { LinkIcon, UploadIcon } from '../icons/icons'
import styles from './VisualSearchPopover.module.css'

type Props = {
  onClose: () => void
  onImage: (src: string) => void
}

export const firstImage = (files: FileList | null | undefined) =>
  Array.from(files ?? []).find((f) => f.type.startsWith('image/'))

export function VisualSearchPopover({ onClose, onImage }: Props) {
  const card = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const [link, setLink] = useState('')

  useEffect(() => {
    card.current?.querySelector<HTMLElement>('button, input')?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (card.current && !card.current.contains(t) && !(t as Element).closest?.('[aria-haspopup="dialog"]')) {
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown)
    }
  }, [onClose])

  const pick = (f?: File) => f && onImage(URL.createObjectURL(f))

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setOver(false)
    pick(firstImage(e.dataTransfer.files))
  }

  const submitLink = (e: { preventDefault(): void; stopPropagation(): void }) => {
    e.preventDefault()
    e.stopPropagation()
    const url = link.trim()
    if (/^https?:\/\//i.test(url)) onImage(url)
  }

  return (
    <motion.div
      ref={card}
      className={styles.card}
      role="dialog"
      aria-label="Search with a photo"
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
    >
      <button
        type="button"
        className={`${styles.drop} ${over ? styles.over : ''}`}
        onClick={() => file.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
      >
        drop a photo of a fabric you saw
      </button>

      {/* a nested form would submit the search, so this is a div that handles Enter */}
      <div className={styles.linkRow}>
        <LinkIcon />
        <label htmlFor="photo-link" className="visually-hidden">
          Paste a link to an image
        </label>
        <input
          id="photo-link"
          className={styles.linkInput}
          type="url"
          placeholder="paste a link"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submitLink(e)}
        />
      </div>

      <button type="button" className={styles.upload} onClick={() => file.current?.click()}>
        <UploadIcon size={16} /> upload
      </button>

      <input
        ref={file}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => pick(firstImage(e.target.files))}
      />
    </motion.div>
  )
}
