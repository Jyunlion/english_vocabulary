import { useState, type ReactNode } from 'react'
import { BlankedSentence } from '@/components/word/sentence-prompt'
import type { Option } from '@/lib/book'
import { cn } from '@/lib/utils'
import { ChoiceStage } from './choice-stage'
import { shuffled } from './kept-practice'
import { KeptTranslation } from './kept-translation'
import { AnswerOption, OptionList, OptionNotes, QuestionLine, SentenceHint } from './question-stage'
import { useChoiceCard } from './use-choice-card'
import { SpokenRightAnswer } from './right-answer'
import { KeyPiece, Verdict } from './verdict'

export type BlankCardProps = { headword: string; isLastTry: boolean; chosen: string | null; onChosen: (term: string, isRight: boolean) => void; onAnswered: (isRight: boolean) => void }

type Props = BlankCardProps & {
  sentence: { text: string; translation: string; focus: string[] }
  question: string
  options: Option[]
  answer: string
  gist?: string
  areShort?: boolean
  prompt?: ReactNode
  hint?: ReactNode
  children?: ReactNode
}

export function BlankCard({ headword, sentence, question, options, answer, gist, areShort = false, prompt, hint, children, isLastTry, chosen, onChosen, onAnswered }: Props) {
  const [shown] = useState(() => shuffled(options))
  const isRight = chosen === answer
  const toKeep = { text: sentence.text, translation: sentence.translation, source: headword }
  const [showsTranslation, setShowsTranslation] = useState(false)
  const terms = shown.map(({ term }) => term)
  const choose = (term: string) => onChosen(term, term === answer)
  const next = () => onAnswered(isRight)
  const heading = useChoiceCard({ terms, chosen, onChosen: choose, onNext: next })

  return (
    <ChoiceStage
      question={
        <>
          {prompt ?? <BlankedSentence example={sentence} candidates={terms} isFilled={chosen !== null} />}
          <h1 ref={heading} tabIndex={-1} className="outline-none">
            <QuestionLine className={cn(prompt !== undefined && 'text-center')}>{question}</QuestionLine>
          </h1>
          {hint}
          {!prompt && <SentenceHint sentence={toKeep} isShown={showsTranslation} isAnswered={chosen !== null} onShown={() => setShowsTranslation(true)} />}
        </>
      }
      answers={
        <OptionList terms={terms} areShort={areShort}>
          {(term, index) => (
            <AnswerOption index={index} lang="en" note={shown[index].meaning} result={chosen === null ? null : { isAnswer: term === answer, isChosen: term === chosen }} onChosen={() => choose(term)}>
              {term}
            </AnswerOption>
          )}
        </OptionList>
      }
      explanation={
        chosen ? (
          <>
            <Verdict isRight={isRight} isAskedAgain={!isRight && !isLastTry} className="mb-2">
              {isRight ? '答對了' : isLastTry ? '答錯了，明天再問一次' : '答錯了'}
            </Verdict>
            {!isRight && <SpokenRightAnswer term={answer} />}
            {prompt ? (
              <KeyPiece>
                {children}
                <KeptTranslation sentence={toKeep} className="mt-2" />
              </KeyPiece>
            ) : (
              children
            )}
            {!prompt && !showsTranslation && <p className="mt-3 leading-relaxed text-muted-foreground">{sentence.translation}</p>}
            <OptionNotes notes={shown.map(({ term, meaning }) => ({ term, note: meaning }))} termLang="en" />
          </>
        ) : null
      }
      isRight={chosen === null ? null : isRight}
      gist={gist}
      onNext={next}
    />
  )
}
