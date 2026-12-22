import type { PartKind, WordPart } from '@/lib/book'
import { cn } from '@/lib/utils'

const partColor: Record<PartKind, string> = {
  prefix: 'text-prefix',
  root: 'text-root-part',
  suffix: 'text-suffix',
}

export function WordParts({ parts }: { parts: WordPart[] | null }) {
  if (!parts?.length) return null
  return (
    <ol className="word-parts flex flex-wrap gap-y-4" aria-label="構詞">
      {parts.map((part, index) => (
        <li key={index} className={cn('word-part border-current', partColor[part.kind])}>
          <span className="block text-2xl leading-tight font-bold sm:text-3xl">{part.form}</span>
          <span className="mt-1 block text-base text-foreground">{part.meaning}</span>
          {part.translation && <span className="block text-base text-foreground">{part.translation}</span>}
        </li>
      ))}
    </ol>
  )
}
