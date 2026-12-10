import { heroPhotoUrl } from '../../fabric/texture'
import { Link } from 'react-router-dom'
import { byId } from '../../data/materials'
import { initialOf } from '../me'
import { ROLE_BADGE, typeLabel, type PostType, type Role } from '../seed'
import styles from './Bits.module.css'

export function Avatar({ name, tint = 'rose', size = 'sm' }: { name: string; tint?: 'rose' | 'sage'; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span className={`${styles.avatar} ${styles[tint]} ${styles[size]}`} aria-hidden="true">
      {initialOf(name)}
    </span>
  )
}

export const RoleBadge = ({ role }: { role: Role }) => <span className={styles.role}>{ROLE_BADGE[role]}</span>

export const VerifiedBadge = () => (
  <span className={styles.verified}>
    <span aria-hidden="true">✓ </span>verified
  </span>
)

export const SourcedBadge = () => (
  <span className={styles.sourced}>
    <span aria-hidden="true">✓ </span>sourced
  </span>
)

export const AnsweredBadge = () => (
  <span className={styles.answered}>
    <span aria-hidden="true">✓ </span>answered
  </span>
)

export const TypeChip = ({ type }: { type: PostType }) => (
  <span className={`${styles.type} ${styles[`t_${type}`]}`}>{typeLabel(type)}</span>
)

/** A material tag: a small round swatch cut from its photo, and its name. */
export function MaterialChip({ id, onRemove }: { id: string; onRemove?: () => void }) {
  const m = byId(id)
  if (!m) return null
  const swatch = <span className={styles.swatch} style={{ backgroundImage: `url(${heroPhotoUrl(m.id)})` }} aria-hidden="true" />
  if (onRemove)
    return (
      <span className={styles.material}>
        {swatch}
        {m.name}
        <button type="button" className={styles.remove} onClick={onRemove} aria-label={`Remove ${m.name}`}>
          ×
        </button>
      </span>
    )
  return (
    <Link to={`/material/${m.id}`} className={styles.material} onClick={(e) => e.stopPropagation()}>
      {swatch}
      {m.name}
    </Link>
  )
}
