import { LetterSlots } from '@/components/word/letter-slots'
import { allMeanings, type Word } from '@/lib/book'
import { breakdownOf } from '@/lib/breakdown'
import { BookReading } from './book-reading'

export function PartsPrompt({ word }: { word: Word }) {
  const { headword, senses, collocation } = word
  const { parts, book, isWholeWord } = breakdownOf(word)
  const meaning = allMeanings(senses)
  return (
    <div>
      <p className="text-[clamp(1.5rem,min(9vw,4.6dvh),3rem)] leading-snug font-bold text-balance sideways:text-xl">{meaning}</p>
      {collocation && !meaning.includes(collocation.meaning) && <p className="mt-3 text-lg">例如「{collocation.meaning}」</p>}
      {parts.length > 0 && (
        <ol aria-label="構詞的意思" className="mt-6 divide-y short:mt-3 border-y border-foreground/20 text-lg">
          {parts.map(({ form, meaning, translation }, index) => (
            <li key={index} className="flex flex-wrap gap-x-3 py-2 short:py-1 sideways:py-0.5">
              <span lang={translation ? 'en' : undefined}>{meaning}</span>
              {translation && <span>{translation}</span>}
              <BookReading parts={isWholeWord ? book : book.filter((part) => part.form === form)} hidesForms />
            </li>
          ))}
        </ol>
      )}
      <p className="mt-8 text-3xl short:mt-4 sideways:mt-2">
        <LetterSlots text={headword} />
      </p>
    </div>
  )
}
