import { Fragment } from 'react'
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
    <div>
      <ol className="word-parts flex flex-wrap gap-y-4" aria-label="構詞">
        {parts.map((part, index) => (
          <li key={index} className={cn('word-part border-current', partColor[part.kind])}>
            <span className="block text-2xl leading-tight font-bold sm:text-3xl">{part.form}</span>
            <span className="mt-1 block text-base text-foreground">{part.meaning}</span>
            {part.translation && <span className="block text-base text-foreground">{part.translation}</span>}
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
  if (changed.length === 0 && !hasLinkingLetters) return null
  return (
    <p className="mt-4 text-muted-foreground">
      {changed.map(({ form, became }) => (
        <Fragment key={form}>
          <span lang="en">{form}</span> 是原本的拼法，放進這個單字後{became ? <>寫成 <span lang="en">{became}</span></> : '變了'}。
        </Fragment>
      ))}
      {hasLinkingLetters && '括號裡的字母只是為了好發音，沒有意思。'}
    </p>
  )
}
