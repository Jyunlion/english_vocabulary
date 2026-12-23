import type { Sense, Word } from '@/lib/book'

type Origin = NonNullable<Word['derivedFrom']>

export function DerivativePrompt({ origin, senses }: { origin: Origin; senses: Sense[] }) {
  return (
    <div>
      <Senses senses={senses} className="text-2xl leading-snug font-bold" />
      <p className="mt-6 text-lg">
        從{' '}
        <strong lang="en" className="text-xl">
          {origin.headword}
        </strong>{' '}
        變化而來，是哪個字？
      </p>
    </div>
  )
}

export function DerivativeDetail({ origin, senses }: { origin: Origin; senses: Sense[] }) {
  return (
    <div className="space-y-7">
      <Senses senses={senses} className="text-xl font-bold" />
      <div>
        <p className="text-muted-foreground">來自</p>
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
