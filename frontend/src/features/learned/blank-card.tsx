import { useState, type ReactNode } from 'react'
import { KeyHint } from '@/components/key-hint'
import { Button } from '@/components/ui/button'
import { Highlighted } from '@/components/word/highlighted'
import { BlankedSentence } from '@/components/word/sentence-prompt'
import { TranslationOnDemand } from '@/components/word/translation-on-demand'
import type { Option } from '@/lib/book'
import { useDoubleTapGuard } from '@/lib/use-double-tap'
import { cn } from '@/lib/utils'
import { AnsweredOption } from './choice-card'
import { shuffled } from './kept-practice'
import { useChoiceCard } from './use-choice-card'
import { RightAnswer } from './right-answer'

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
  const heading = useChoiceCard({ terms: shown.map(({ term }) => term), chosen, onChosen, onNext: () => onAnswered(isRight) })
  const unlessDoubleTap = useDoubleTapGuard(chosen)

  return (
    <>
      <div className="flex-1 sideways:grid sideways:grid-cols-2 sideways:content-start">
        <section className="min-w-0 bg-field px-5 py-8 sideways:py-4 sm:px-8">
          {chosen ? (
            <p lang="en" className="text-2xl leading-relaxed">
              <Highlighted example={sentence} />
            </p>
          ) : (
            (prompt ?? (
              <>
                <BlankedSentence example={sentence} />
                <TranslationOnDemand>{sentence.translation}</TranslationOnDemand>
              </>
            ))
          )}
          <h1 ref={heading} tabIndex={-1} className="mt-6 text-xl leading-snug font-bold outline-none">
            {question}
          </h1>
        </section>
        <ul className={cn('grid content-start gap-3 px-5 py-6 sideways:grid-cols-[minmax(0,1fr)] sideways:gap-2 sideways:py-3 sm:px-8', areShort ? 'grid-cols-[repeat(auto-fit,minmax(min(9rem,100%),1fr))] sm:grid-cols-2' : 'grid-cols-[minmax(0,1fr)]')}>
          {shown.map(({ term, meaning }, index) => (
            <li key={term}>
              {chosen ? (
                <AnsweredOption term={term} meaning={meaning} isAnswer={term === answer} isChosen={term === chosen} />
              ) : (
                <Button variant="outline" className="h-auto min-h-14 w-full justify-start px-5 py-3 sideways:min-h-12 sideways:py-2 text-left text-lg whitespace-normal" lang="en" onClick={unlessDoubleTap(() => onChosen(term))}>
                  <KeyHint>{index + 1}</KeyHint>
                  {term}
                </Button>
              )}
            </li>
          ))}
        </ul>
        {chosen && (
          <div className="col-span-full px-5 pb-7 sideways:pt-4 sm:px-8">
            <p role="status" className="mb-3 text-xl font-bold">
              {isRight ? '答對了' : isLastTry ? '答錯了，明天再問一次' : '答錯了，等一下再問一次'}
            </p>
            {!isRight && <RightAnswer term={answer} meaning={options.find(({ term }) => term === answer)?.meaning} />}
            {children}
            <p className="mt-3 leading-relaxed text-muted-foreground">{sentence.translation}</p>
          </div>
        )}
      </div>
      {chosen && (
        <footer className="sticky bottom-0 bg-background px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-8">
          <Button className="h-14 w-full text-lg" onClick={unlessDoubleTap(() => onAnswered(isRight))}>
            下一個
          </Button>
        </footer>
      )}
    </>
  )
}
