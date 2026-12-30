import type { ReactNode } from 'react'
import { AnswerSpot } from '@/components/word/answer-spot'
import { ReadAloudButton } from '@/components/word/read-aloud-button'
import { WordParts } from '@/components/word/word-parts'
import { LetterSlots } from '@/components/word/letter-slots'
import { relationLabel, relationText, shortMeaning, type Sense, type Word } from '@/lib/book'

type Origin = NonNullable<Word['relatedTo']>
type Props = { term: string; origin: Origin; senses: Sense[] }

export function RelatedPrompt({ term, origin, senses }: Props) {
  return (
    <div>
      <Senses senses={senses} className="text-[clamp(1.5rem,min(9vw,4.6dvh),3rem)] leading-snug font-bold text-balance sideways:text-xl" />
      <p className="mt-6 text-lg">
        <strong lang="en" className="text-xl">
          {origin.headword}
        </strong>{' '}
        的{relationLabel[origin.relation]}{term.includes(' ') ? '說法' : '字'}
      </p>
      {origin.relation !== 'derivative' && (
        <p className="mt-3 text-3xl">
          <LetterSlots text={term} />
        </p>
      )}
    </div>
  )
}

export function RelatedDetail({ term, origin, senses }: Props) {
  return (
    <div className="space-y-7">
      <div>
        <AnswerSpot>
          <Senses senses={senses} className="text-xl font-bold" />
        </AnswerSpot>
        <ReadAloudButton text={term} label="聽發音" />
      </div>
      <div>
        <p className="text-muted-foreground">{relationText[origin.relation]}</p>
        <p lang="en" className="mt-1 text-xl font-bold">
          {origin.headword}
        </p>
        <Senses senses={origin.senses} className="mt-1 mb-4 text-lg" />
        <OriginParts origin={origin} />
      </div>
    </div>
  )
}

export function RelatedOrigin({ origin, children }: { origin: Origin; children: ReactNode }) {
  return (
    <div>
      <p className="text-lg">
        <span className="mr-2 text-base text-muted-foreground">{relationText[origin.relation]}</span>
        <strong lang="en" className="mr-2">
          {origin.headword}
        </strong>
        {shortMeaning(origin.senses)}
      </p>
      <OriginParts origin={origin} />
      {children}
    </div>
  )
}

function OriginParts({ origin: { headword, parts, origin } }: { origin: Origin }) {
  if (!parts?.length) return null
  return (
    <div className="mt-3">
      <WordParts parts={parts} headword={headword} />
      {origin && <p className="mt-4 leading-relaxed">{origin}</p>}
    </div>
  )
}

function Senses({ senses, className }: { senses: Sense[]; className: string }) {
  return (
    <ul className={className}>
      {senses.map(({ partOfSpeech, meaning }, index) => (
        <li key={index}>
          {partOfSpeech && <span className="mr-2 text-base font-normal text-muted-foreground">{partOfSpeech}</span>}
          {meaning}
        </li>
      ))}
    </ul>
  )
}
