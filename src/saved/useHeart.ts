import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Material } from '../data/materials'
import { useProjects } from '../projects/ProjectsContext'
import { useSaved } from './SavedContext'

const UNDO_MS = 6000

/**
 * The heart on swatch cards and the material page: saves or unsaves a material,
 * with a paper toast ("Saved to wishlist · View" or "Removed · Undo").
 */
export function useHeart(m: Material) {
  const { inWishlist, addWish, removeWish, restoreWish } = useSaved()
  const { toast } = useProjects()
  const navigate = useNavigate()
  const saved = inWishlist(m.id)

  const toggle = useCallback(() => {
    if (!saved) {
      addWish(m.id)
      toast({ text: 'Saved to wishlist ·', action: { label: 'View', onClick: () => navigate('/wishlist') }, ms: 4200 })
      return
    }
    const gone = removeWish(m.id)
    if (gone)
      toast({
        text: 'Removed ·',
        ms: UNDO_MS,
        action: { label: 'Undo', onClick: () => restoreWish(gone.entry, gone.at) },
      })
  }, [saved, addWish, removeWish, restoreWish, toast, navigate, m.id])

  const label = saved ? `Remove ${m.name} from wishlist` : `Save ${m.name} to wishlist`
  return { saved, toggle, label }
}
