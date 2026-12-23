import { ReadAloudButton } from '@/components/word/read-aloud-button'
import type { Sense, Word } from '@/lib/book'

type Origin = NonNullable<Word['relatedTo']>
type Props = { term: string; origin: Origin; senses: Sense[] }

const relationText: Record<Origin['relation'], string> = { derivative: '來自', synonym: '意思相近的', antonym: '意思相反的' }

export function RelatedPrompt({ term, origin, senses }: Props) {
  const headword = (
    <strong lang="en" className="text-xl">
      {origin.headword}
    </strong>
  )
  return (
    <div>
      <Senses senses={senses} className="text-2xl leading-snug font-bold" />
      <p className="mt-6 text-lg">
        {origin.relation === 'derivative' ? (
          <>從 {headword} 變化而來，是哪個字？</>
        ) : (
          <>
            和 {headword} 意思{origin.relation === 'synonym' ? '相近' : '相反'}，<span lang="en">{term[0]}</span> 開頭，是哪個{term.includes(' ') ? '說法' : '字'}？
          </>
        )}
      </p>
    </div>
  )
}

export function RelatedDetail({ term, origin, senses }: Props) {
  return (
    <div className="space-y-7">
      <div>
        <Senses senses={senses} className="text-xl font-bold" />
        <ReadAloudButton text={term} label="聽發音" />
      </div>
      <div>
        <p className="text-muted-foreground">{relationText[origin.relation]}</p>
        <p lang="en" className="mt-1 text-xl font-bold">
          {origin.headword}
        </p>
        <Senses senses={origin.senses} className="mt-1 text-lg" />
      </div>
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
