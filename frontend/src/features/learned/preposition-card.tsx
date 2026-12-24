import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Highlighted } from '@/components/word/highlighted'
import { BlankedSentence } from '@/components/word/sentence-prompt'
import type { Pattern } from '@/lib/book'
import { useDoubleTapGuard } from '@/lib/use-double-tap'
import { AnsweredOption } from './choice-card'
import { shuffled } from './kept-practice'
import { useChoiceCard } from './use-choice-card'

const optionGrid = 'grid grid-cols-[repeat(auto-fit,minmax(min(9rem,100%),1fr))] gap-3 px-5 py-6 sm:px-8'

type PrepositionCardProps = { pattern: Pattern; chosen: string | null; onChosen: (term: string) => void; onAnswered: (isRight: boolean) => void }

export function PrepositionCard({ pattern, chosen, onChosen, onAnswered }: PrepositionCardProps) {
  const [answer] = pattern.focus
  const [shown] = useState(() => shuffled([answer, ...pattern.wrong]))
  const isRight = chosen === answer
  const heading = useChoiceCard({ terms: shown, chosen, onChosen, onNext: () => onAnswered(isRight) })
  const unlessDoubleTap = useDoubleTapGuard(chosen)

  return (
    <>
      <div className="flex-1">
        <section className="bg-field px-5 py-8 sm:px-8">
          {chosen ? (
            <p lang="en" className="text-2xl leading-relaxed">
              <Highlighted example={pattern} />
            </p>
          ) : (
            <BlankedSentence example={pattern} />
          )}
          <h1 ref={heading} tabIndex={-1} className="mt-6 text-xl leading-snug font-bold outline-none">
            空格裡是哪一個介系詞？
          </h1>
        </section>
        <ul className={optionGrid}>
          {shown.map((term) => (
            <li key={term}>
              {chosen ? (
                <AnsweredOption term={term} meaning="" isAnswer={term === answer} isChosen={term === chosen} />
              ) : (
                <Button variant="outline" className="h-auto min-h-14 w-full justify-start px-5 py-3 text-left text-lg whitespace-normal" lang="en" onClick={unlessDoubleTap(() => onChosen(term))}>
                  {term}
                </Button>
              )}
            </li>
          ))}
        </ul>
        {chosen && (
          <div className="px-5 pb-7 sm:px-8">
            <p role="status" className="mb-3 text-xl font-bold">
              {isRight ? '答對了' : '答錯了，等一下再問一次'}
            </p>
            <p className="text-lg">
              <span lang="en" className="mr-3 font-bold">
                {pattern.phrase}
              </span>
              {pattern.meaning}
            </p>
            <p className="mt-3 leading-relaxed text-muted-foreground">{pattern.translation}</p>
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
