import { WordParts } from '@/components/word/word-parts'
import type { AffixSample as Sample } from '@/lib/book'

export function AffixSample({ sample }: { sample: Sample }) {
  return (
    <div className="mt-3 bg-field px-4 py-3">
      <p className="text-lg">
        <span lang="en" className="mr-3 font-bold">
          {sample.headword}
        </span>
        {sample.senses.map(({ partOfSpeech, meaning }) => (
          <span key={meaning}>
            <span className="mr-2 text-base text-muted-foreground">{partOfSpeech}</span>
            {meaning}
          </span>
        ))}
      </p>
      {sample.parts.length > 1 && (
        <div className="mt-2">
          <WordParts parts={sample.parts} headword={sample.headword} />
        </div>
      )}
    </div>
  )
}
