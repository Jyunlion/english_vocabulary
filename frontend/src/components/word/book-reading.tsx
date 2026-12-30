import { BookOpen } from 'lucide-react'
import type { WordPart } from '@/lib/book'

export function BookReading({ parts, hidesForms = false }: { parts: WordPart[]; hidesForms?: boolean }) {
  if (parts.length === 0) return null
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 text-base text-muted-foreground">
      <BookOpen role="img" aria-label="書上寫的" className="size-[1.1em] shrink-0" />
      {parts.map(({ form, meaning, translation }, index) => (
        <span key={index}>
          {!hidesForms && meaning !== form && <strong className="mr-1.5">{form}</strong>}
          {[meaning, translation].filter(Boolean).join(' ')}
        </span>
      ))}
    </span>
  )
}
