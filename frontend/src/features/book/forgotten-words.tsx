import { cn } from '@/lib/utils'
import { useReadingWords } from './api'

type Props = { readingId: number; title: string; onLookup: (headword: string) => void; withMeanings?: boolean; className?: string }

export function ForgottenWords({ readingId, title, onLookup, withMeanings = false, className }: Props) {
  const { data = [] } = useReadingWords(String(readingId))
  const forgotten = data.filter(({ forgottenLately }) => forgottenLately)
  if (forgotten.length === 0) return null
  return (
    <section aria-label={title.replace('：', '')} className={className}>
      <p className="text-lg">{title}</p>
      <ul className={cn(!withMeanings && 'flex flex-wrap gap-x-5')}>
        {forgotten.map(({ id, headword, senses }) => (
          <li key={id}>
            <button
              type="button"
              lang="en"
              className="min-h-11 text-lg font-bold underline decoration-2 underline-offset-[0.3em] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              onClick={() => onLookup(headword)}
            >
              {headword}
            </button>
            {withMeanings && <span className="ml-3">{senses[0]?.meaning}</span>}
          </li>
        ))}
      </ul>
    </section>
  )
}
