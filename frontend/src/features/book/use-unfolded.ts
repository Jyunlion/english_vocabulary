import { useState } from 'react'
import { keep, kept } from '@/lib/kept-today'

const storageKey = 'book-unfolded'

export function useUnfolded() {
  const [unfolded, setUnfolded] = useState(() => kept<string[]>(storageKey) ?? [])

  function unfold(name: string, isUnfolded: boolean) {
    const others = unfolded.filter((other) => other !== name)
    const next = isUnfolded ? [...others, name] : others
    keep(storageKey, next)
    setUnfolded(next)
  }

  return { unfolded, unfold }
}
