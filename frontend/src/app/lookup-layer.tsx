import { useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { WordLookup } from '@/features/book/word-lookup'
import { LookupContext } from '@/lib/lookup'

type Opened = { page: string; words: string[] }

export function LookupLayer({ children }: { children: ReactNode }) {
  const { key: page } = useLocation()
  const [opened, setOpened] = useState<Opened>({ page, words: [] })
  const words = opened.page === page ? opened.words : []
  const current = words.at(-1)
  return (
    <LookupContext value={(headword) => setOpened({ page, words: [...words, headword] })}>
      {children}
      {current && <WordLookup key={words.length} text={current} onClose={() => setOpened({ page, words: words.slice(0, -1) })} />}
    </LookupContext>
  )
}
