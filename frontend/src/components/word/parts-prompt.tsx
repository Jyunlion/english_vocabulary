import { allMeanings, type Word } from '@/lib/book'

export function PartsPrompt({ word: { headword, parts, senses, collocation } }: { word: Word }) {
  return (
    <div>
      <p className="text-2xl leading-snug font-bold">{allMeanings(senses)}</p>
      {collocation && <p className="mt-3 text-lg">例如「{collocation.meaning}」</p>}
      {parts && parts.length > 0 && (
        <ol aria-label="構詞的意思" className="mt-6 divide-y border-y border-foreground/20 text-lg">
          {parts.map(({ meaning, translation }, index) => (
            <li key={index} className="flex flex-wrap gap-x-3 py-2">
              <span lang={translation ? 'en' : undefined}>{meaning}</span>
              {translation && <span>{translation}</span>}
            </li>
          ))}
        </ol>
      )}
      <p className="mt-6">
        {parts && parts.length > 0 && '拆開來是這幾個意思。'}是哪個單字，開頭是{' '}
        <strong lang="en" className="text-xl">
          {headword[0]}
        </strong>
        。
      </p>
    </div>
  )
}
