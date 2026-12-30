import { useState } from 'react'
import { RevealButton } from '@/components/reveal-button'
import { Highlighted } from '@/components/word/highlighted'
import { KeepSentenceButton } from '@/components/word/keep-sentence-button'
import { WordParts } from '@/components/word/word-parts'
import type { StudiedWord } from '@/features/book/api'
import { allMeanings, partsGist, type BeyondQuestion } from '@/lib/book'
import { ChoiceStage } from './choice-stage'
import { shuffled } from './kept-practice'
import { AnswerOption, OptionList, SpentWhenAnswered } from './question-stage'
import { SpokenQuestion } from './spoken-question'
import { useChoiceCard } from './use-choice-card'
import { KeyPiece, Verdict } from './verdict'

type Props = { word: StudiedWord; question: BeyondQuestion; chosen: string | null; onChosen: (meaning: string, isRight: boolean) => void; onPartsShown: () => void; onAnswered: (isRight: boolean) => void }

export function BeyondCard({ word, question: { sentence, wrong }, chosen, onChosen, onPartsShown, onAnswered }: Props) {
  const answer = word.senses[0].meaning.split('；')[0]
  const [shown] = useState(() => shuffled([answer, ...wrong]))
  const [showsParts, setShowsParts] = useState(false)
  const isRight = chosen === answer
  const choose = (meaning: string) => onChosen(meaning, meaning === answer)
  const showParts = () => {
    setShowsParts(true)
    onPartsShown()
  }
  const next = () => onAnswered(isRight)
  const heading = useChoiceCard({ terms: shown, chosen, onChosen: choose, onNext: next })

  return (
    <ChoiceStage
      question={
        <>
          <SpokenQuestion ref={heading} word={word} tag="書外">
            是什麼意思？
          </SpokenQuestion>
          <div className="relative mt-5 sideways:mt-2">
            <p lang="en" className="pr-9 text-xl leading-relaxed sideways:text-lg">
              <Highlighted example={sentence} />
            </p>
            {chosen !== null && <KeepSentenceButton sentence={{ text: sentence.text, translation: sentence.translation, source: word.headword }} className="absolute -top-1.5 -right-3" />}
          </div>
          {!showsParts && (
            <SpentWhenAnswered isAnswered={chosen !== null}>
              <RevealButton className="mt-1 self-start" onClick={showParts}>
                猜不出來，看拆開的部分
              </RevealButton>
            </SpentWhenAnswered>
          )}
          {showsParts && (
            <div className="mt-5 sideways:mt-2">
              <WordParts parts={word.parts} headword={word.headword} />
            </div>
          )}
        </>
      }
      answers={
        <OptionList terms={shown}>
          {(meaning, index) => (
            <AnswerOption index={index} result={chosen === null ? null : { isAnswer: meaning === answer, isChosen: meaning === chosen }} onChosen={() => choose(meaning)}>
              {meaning}
            </AnswerOption>
          )}
        </OptionList>
      }
      explanation={
        chosen ? (
          <div className="space-y-3">
            <Verdict isRight={isRight} isAskedAgain={!isRight}>
              {isRight ? '猜對了' : '沒猜對'}
            </Verdict>
            <KeyPiece className="space-y-3">
              <WordParts parts={showsParts ? null : word.parts} headword={word.headword} origin={word.origin} />
            </KeyPiece>
            <p className="text-lg">
              <span lang="en" className="mr-3 font-bold">
                {word.headword}
              </span>
              {allMeanings(word.senses)}
            </p>
            <p className="leading-relaxed text-muted-foreground">{sentence.translation}</p>
          </div>
        ) : null
      }
      isRight={chosen === null ? null : isRight}
      gist={(!showsParts && partsGist(word.parts)) || word.origin}
      onNext={next}
    />
  )
}
