import type { StudiedWord } from '@/features/book/api'
import type { UseClue } from './missed-uses'

export function UseNote({ word, use }: { word: StudiedWord; use: UseClue | null }) {
  const phrase = use === 'preposition' ? word.pattern : use === 'collocation' ? word.collocation : null
  if (phrase) {
    return (
      <p>
        <span lang="en" className="mr-3 font-bold break-words">
          {phrase.phrase}
        </span>
        {phrase.meaning}
      </p>
    )
  }
  const reason = use === 'word-form' ? word.wordForm?.reason : use === 'near-synonym' ? word.nearSynonym?.difference : null
  return reason ? <p>{reason}</p> : null
}
