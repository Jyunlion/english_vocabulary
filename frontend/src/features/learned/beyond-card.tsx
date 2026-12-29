import { useState } from 'react'
import { RevealButton } from '@/components/reveal-button'
import { fittingHeadword } from '@/components/word/headword-size'
import { Highlighted } from '@/components/word/highlighted'
import { ReadAloudButton } from '@/components/word/read-aloud-button'
import { WordParts } from '@/components/word/word-parts'
import type { StudiedWord } from '@/features/book/api'
import { allMeanings, type BeyondQuestion } from '@/lib/book'
import { cn } from '@/lib/utils'
import { AnsweredOption } from './choice-card'
import { shuffled } from './kept-practice'
import { NextFooter, OptionButton, OptionList, QuestionLine, QuestionStage } from './question-stage'
import { useChoiceCard } from './use-choice-card'
import { Verdict } from './verdict'

type Props = { word: StudiedWord; question: BeyondQuestion; chosen: string | null; onChosen: (meaning: string) => void; onAnswered: (isRight: boolean) => void }

export function BeyondCard({ word, question: { sentence, wrong }, chosen, onChosen, onAnswered }: Props) {
  const answer = word.senses[0].meaning.split('；')[0]
  const [shown] = useState(() => shuffled([answer, ...wrong]))
  const [showsParts, setShowsParts] = useState(false)
  const isRight = chosen === answer
  const { heading, stage, choose } = useChoiceCard({ terms: shown, chosen, onChosen, onNext: () => onAnswered(isRight) })
  const spelling = fittingHeadword(word.headword, chosen ? 'fitted' : 'front')

  return (
    <>
      <QuestionStage
        ref={stage}
        question={
          <>
            <h1 ref={heading} tabIndex={-1} className="outline-none">
              <span lang="en" data-opens="word" style={spelling.style} className={cn('block', spelling.className)}>
                {word.headword}
              </span>
              <QuestionLine isAnswered={chosen !== null}>書裡沒有這個字，猜猜看是什麼意思？</QuestionLine>
            </h1>
            <p lang="en" data-opens="sentence" className={cn('leading-relaxed sideways:mt-2 sideways:text-lg', chosen ? 'mt-3 text-lg' : 'mt-5 text-xl')}>
              <Highlighted example={sentence} />
            </p>
            {!chosen && !showsParts && (
              <RevealButton className="mt-1 self-start" onClick={() => setShowsParts(true)}>
                猜不出來，看拆開的部分
              </RevealButton>
            )}
            {!chosen && showsParts && (
              <div className="mt-5 sideways:mt-2">
                <WordParts parts={word.parts} headword={word.headword} />
              </div>
            )}
          </>
        }
        answers={
          <OptionList terms={shown}>
            {(meaning, index) =>
              chosen ? (
                <AnsweredOption meaning={meaning} isAnswer={meaning === answer} isChosen={meaning === chosen} />
              ) : (
                <OptionButton index={index} onChosen={() => choose(meaning)}>
                  {meaning}
                </OptionButton>
              )
            }
          </OptionList>
        }
        explanation={
          chosen ? (
            <div className="space-y-4">
              <Verdict isRight={isRight}>{isRight ? '猜對了' : '沒猜對，等一下再問一次'}</Verdict>
              <div className="flex flex-wrap items-center gap-x-4">
                <p className="text-lg">
                  <span lang="en" className="mr-3 font-bold">
                    {word.headword}
                  </span>
                  {allMeanings(word.senses)}
                </p>
                <ReadAloudButton text={word.headword} label="聽發音" />
              </div>
              <WordParts parts={word.parts} headword={word.headword} />
              <p className="leading-relaxed">{word.origin}</p>
              <p className="text-muted-foreground">{sentence.translation}</p>
            </div>
          ) : undefined
        }
      />
      {chosen && <NextFooter onNext={() => onAnswered(isRight)} />}
    </>
  )
}
