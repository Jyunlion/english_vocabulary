import { LetterSlots } from '@/components/word/letter-slots'
import { allMeanings, type Word } from '@/lib/book'

export function PartsPrompt({ word: { headword, parts, senses, collocation } }: { word: Word }) {
  const meaning = allMeanings(senses)
  return (
    <div>
      <p className="text-2xl leading-snug font-bold">{meaning}</p>
      {collocation && !meaning.includes(collocation.meaning) && <p className="mt-3 text-lg">例如「{collocation.meaning}」</p>}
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
      <p className="mt-7 text-3xl">
        <LetterSlots text={headword} />
      </p>
    </div>
  )
}
