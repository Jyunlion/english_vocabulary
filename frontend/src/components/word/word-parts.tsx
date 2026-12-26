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
    <div className="@container">
      <ol className="word-parts flex flex-wrap gap-y-4" aria-label="構詞">
        {parts.map((part, index) => (
          <li key={index} className={cn('word-part border-current', partColor[part.kind])}>
            <span className="word-part-form block text-2xl leading-tight font-bold sm:text-3xl">{part.form}</span>
            <span className="word-part-meaning mt-1 block text-base text-foreground">{part.meaning}</span>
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
    <p className="mt-4 text-muted-foreground">
      {told.map(({ form, became }) => (
        <Fragment key={form}>
          <span lang="en">{form}</span> 是原本的拼法，放進這個單字後寫成 <span lang="en">{became}</span>。
        </Fragment>
      ))}
      {blended.length === 1 && <><span lang="en">{blended[0].form}</span> 是原本的拼法，放進這個單字後變了。</>}
      {blended.length > 1 && <><span lang="en">{blended.map(({ form }) => form).join('、')}</span> 接在一起後，拼法跟著變了，整個寫成 <span lang="en">{headword}</span>。</>}
      {hasLinkingLetters && '括號裡的字母只是把前後接起來，沒有另外的意思。'}
    </p>
  )
}
