import { Link } from 'react-router-dom'
import { byId } from '../data/materials'
import { useSaved } from '../saved/SavedContext'
import { PinBoard } from '../components/PinBoard/PinBoard'
import { ComingNext } from './ComingNext'
import styles from './Saved.module.css'

/** /wishlist: quick saves, as swatch cards. */
export function WishlistPage() {
  const { wishlist } = useSaved()
  const items = wishlist.flatMap((id) => {
    const m = byId(id)
    return m ? [{ material: m, label: m.family }] : []
  })
  return (
    <ComingNext title="Wishlist" wide={items.length > 0}>
      {items.length ? (
        <div className={styles.board}>
          <PinBoard items={items} label="Saved materials" />
        </div>
      ) : (
        <p className={styles.note}>
          tap the ribbon on any swatch to keep it here. <Link to="/library">Browse the Swatch Library</Link>
        </p>
      )}
    </ComingNext>
  )
}
