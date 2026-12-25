import type { StudiedWord } from '@/features/book/api'
import { Highlighted } from '@/components/word/highlighted'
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
  const sentence = use === 'word-form' ? word.wordForm : use === 'near-synonym' ? word.nearSynonym : null
  if (!sentence) return null
  return (
    <>
      <p lang="en">
        <Highlighted example={sentence} />
      </p>
      <p>{'reason' in sentence ? sentence.reason : sentence.difference}</p>
    </>
  )
}
