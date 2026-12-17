import { useCallback } from 'react'
import type { Seller } from '../data/materials'
import { useSaved } from './SavedContext'
import { flyToBag } from './sample'

/**
 * Adds one seller's sample of a material to the bag, once: the same sample from the
 * same seller is never added twice. A small copy of the swatch flies from `from` to the
 * header bag; the header count waits for it to land.
 */
export function useAddSample() {
  const { inBag, addToBag } = useSaved()
  return useCallback(
    (materialId: string, s: Pick<Seller, 'seller' | 'product'>, from?: Element | null) => {
      if (inBag(materialId, s.seller, s.product)) return false
      addToBag({ materialId, seller: s.seller, product: s.product })
      flyToBag(from, materialId)
      return true
    },
    [inBag, addToBag],
  )
}
