import type { StudiedWord } from '@/features/book/api'
import { Highlighted } from '@/components/word/highlighted'
import type { Example } from '@/lib/book'
import type { UseClue } from './missed-uses'
import { isSecondSentenceNext } from './sentence-turns'

export function UseNote({ word, use, isRetest }: { word: StudiedWord; use: UseClue | null; isRetest: boolean }) {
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
  const wasSecond = use !== null && isSecondSentenceNext(use, word.id, isRetest)
  if (use === 'word-form' && word.wordForm) {
    const question = (wasSecond && word.wordForm.again) || word.wordForm
    return <AskedSentence sentence={question} explanation={question.reason} />
  }
  if (use === 'near-synonym' && word.nearSynonym) {
    const { nearSynonym } = word
    return <AskedSentence sentence={(wasSecond && nearSynonym.again) || nearSynonym} explanation={nearSynonym.difference} />
  }
  return null
}

function AskedSentence({ sentence, explanation }: { sentence: Pick<Example, 'text' | 'focus'>; explanation: string }) {
  return (
    <>
      <p lang="en">
        <Highlighted example={sentence} />
      </p>
      <p>{explanation}</p>
    </>
  )
}
