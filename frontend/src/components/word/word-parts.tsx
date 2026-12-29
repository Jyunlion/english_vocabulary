import { MoveRight } from 'lucide-react'
import type { PartKind, WordPart } from '@/lib/book'
import { cn } from '@/lib/utils'
import { changedForms } from './changed-forms'

const partColor: Record<PartKind, string> = {
  prefix: 'text-prefix',
  root: 'text-root-part',
  suffix: 'text-suffix',
}

export function WordParts({ parts, headword }: { parts: WordPart[] | null; headword: string }) {
  if (!parts?.length) return null
  return (
    <div className="@container flex flex-wrap items-end gap-x-6 gap-y-2">
      <ol className="word-parts flex flex-wrap gap-y-4" aria-label="構詞">
        {parts.map((part, index) => (
          <li key={index} className={cn('word-part border-current', partColor[part.kind])}>
            <span className="word-part-form block text-2xl leading-tight font-bold sm:text-3xl">{part.form}</span>
            {part.meaning !== part.form && <span className="word-part-meaning mt-1 block text-base text-foreground">{part.meaning}</span>}
            {part.translation && <span className="word-part-meaning block text-base text-foreground">{part.translation}</span>}
          </li>
        ))}
      </ol>
      <PartsNote parts={parts} headword={headword} />
    </div>
  )
}

function PartsNote({ parts, headword }: { parts: WordPart[]; headword: string }) {
  const changed = changedForms(parts, headword)
  const hasLinkingLetters = parts.some(({ form }) => form.includes('('))
  const told = changed.filter(({ became }) => became)
  const blended = changed.filter(({ became }) => !became)
  if (changed.length === 0 && !hasLinkingLetters) return null
  return (
    <ul className="space-y-1 text-muted-foreground">
      {told.map(({ form, became }) => (
        <Spelling key={form} from={form} to={became ?? headword} />
      ))}
      {blended.length > 0 && <Spelling from={blended.map(({ form }) => form).join(' + ')} to={headword} />}
      {hasLinkingLetters && <li>括號裡的字母只是連接，沒有意思</li>}
    </ul>
  )
}

function Spelling({ from, to }: { from: string; to: string }) {
  return (
    <li className="flex flex-wrap items-center gap-2">
      拼法
      <span lang="en">{from}</span>
      <MoveRight role="img" aria-label="變成" className="size-5" />
      <span lang="en" className="font-bold text-foreground">
        {to}
      </span>
    </li>
  )
}
