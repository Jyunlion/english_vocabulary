import { useState, type ReactNode } from 'react'
import { Highlighted } from '@/components/word/highlighted'
import { BlankedSentence } from '@/components/word/sentence-prompt'
import { TranslationOnDemand } from '@/components/word/translation-on-demand'
import type { Option } from '@/lib/book'
import { cn } from '@/lib/utils'
import { AnsweredOption } from './choice-card'
import { shuffled } from './kept-practice'
import { NextFooter, OptionButton, OptionList, QuestionLine, QuestionStage } from './question-stage'
import { useChoiceCard } from './use-choice-card'
import { SpokenRightAnswer } from './right-answer'
import { Verdict } from './verdict'

export type BlankCardProps = { isLastTry: boolean; chosen: string | null; onChosen: (term: string) => void; onAnswered: (isRight: boolean) => void }

type Props = BlankCardProps & {
  sentence: { text: string; translation: string; focus: string[] }
  question: string
  options: Option[]
  answer: string
  areShort?: boolean
  prompt?: ReactNode
  children?: ReactNode
}

export function BlankCard({ sentence, question, options, answer, areShort = false, prompt, children, isLastTry, chosen, onChosen, onAnswered }: Props) {
  const [shown] = useState(() => shuffled(options))
  const isRight = chosen === answer
  const { heading, stage, choose } = useChoiceCard({ terms: shown.map(({ term }) => term), chosen, onChosen, onNext: () => onAnswered(isRight) })

  return (
    <>
      <QuestionStage
        ref={stage}
        question={
          <>
            {chosen ? (
              <p lang="en" data-opens="sentence" className="text-xl leading-relaxed sm:text-2xl sideways:text-lg">
                <Highlighted example={sentence} />
              </p>
            ) : (
              (prompt ?? <BlankedSentence example={sentence} />)
            )}
            <h1 ref={heading} tabIndex={-1} className="outline-none">
              <QuestionLine isAnswered={chosen !== null} className={cn(prompt !== undefined && 'text-center')}>
                {question}
              </QuestionLine>
            </h1>
            {!chosen && !prompt && <TranslationOnDemand>{sentence.translation}</TranslationOnDemand>}
          </>
        }
        answers={
          <OptionList terms={shown.map(({ term }) => term)} areShort={areShort}>
            {(term, index) =>
              chosen ? (
                <AnsweredOption term={term} meaning={shown[index].meaning} isAnswer={term === answer} isChosen={term === chosen} />
              ) : (
                <OptionButton index={index} lang="en" onChosen={() => choose(term)}>
                  {term}
                </OptionButton>
              )
            }
          </OptionList>
        }
        explanation={
          chosen ? (
            <>
              <Verdict isRight={isRight} className="mb-3">
                {isRight ? '答對了' : isLastTry ? '答錯了，明天再問一次' : '答錯了，等一下再問一次'}
              </Verdict>
              {!isRight && <SpokenRightAnswer term={answer} />}
              {children}
              <p className="mt-3 leading-relaxed text-muted-foreground">{sentence.translation}</p>
            </>
          ) : undefined
        }
      />
      {chosen && <NextFooter onNext={() => onAnswered(isRight)} />}
    </>
  )
}
