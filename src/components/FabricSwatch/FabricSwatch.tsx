import { useEffect, useState } from 'react'
import { fabricDataUri, heroPhotoUrl } from '../../fabric/texture'
import styles from './FabricSwatch.module.css'

// Remember which photos exist so each one is only probed once per visit.
const photoKnown = new Map<string, boolean>()

function usePhoto(id: string) {
  const [has, setHas] = useState(() => photoKnown.get(id) ?? false)
  useEffect(() => {
    if (photoKnown.has(id)) {
      setHas(photoKnown.get(id)!)
      return
    }
    let live = true
    const img = new Image()
    img.onload = () => {
      photoKnown.set(id, true)
      if (live) setHas(true)
    }
    img.onerror = () => photoKnown.set(id, false)
    img.src = heroPhotoUrl(id)
    return () => {
      live = false
    }
  }, [id])
  return has
}

type Props = { id: string; className?: string; pinked?: boolean }

/** The cloth itself: the real photo when there is one, otherwise the generated weave. Pinked edges by default. */
export function FabricSwatch({ id, className = '', pinked = true }: Props) {
  const photo = usePhoto(id)
  return (
    <div className={`${styles.swatch} ${pinked ? styles.pinked : ''} ${className}`} aria-hidden="true">
      <img src={photo ? heroPhotoUrl(id) : fabricDataUri(id)} alt="" draggable={false} />
    </div>
  )
}
