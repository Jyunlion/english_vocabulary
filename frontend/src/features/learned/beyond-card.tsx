import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { RevealButton } from '@/components/reveal-button'
import { KeyHint } from '@/components/key-hint'
import { Button } from '@/components/ui/button'
import { Highlighted } from '@/components/word/highlighted'
import { ReadAloudButton } from '@/components/word/read-aloud-button'
import { WordParts } from '@/components/word/word-parts'
import type { StudiedWord } from '@/features/book/api'
import { allMeanings, type BeyondQuestion } from '@/lib/book'
import { useDoubleTapGuard } from '@/lib/use-double-tap'
import { cn } from '@/lib/utils'
import { shuffled } from './kept-practice'
import { useChoiceCard } from './use-choice-card'
import { Verdict } from './verdict'

type Props = { word: StudiedWord; question: BeyondQuestion; chosen: string | null; onChosen: (meaning: string) => void; onAnswered: (isRight: boolean) => void }

export function BeyondCard({ word, question: { sentence, wrong }, chosen, onChosen, onAnswered }: Props) {
  const answer = word.senses[0].meaning.split('；')[0]
  const [shown] = useState(() => shuffled([answer, ...wrong]))
  const [showsParts, setShowsParts] = useState(false)
  const isRight = chosen === answer
  const heading = useChoiceCard({ terms: shown, chosen, onChosen, onNext: () => onAnswered(isRight) })
  const unlessDoubleTap = useDoubleTapGuard(chosen)

  return (
    <>
      <div className="flex-1 sideways:grid sideways:grid-cols-2 sideways:content-start">
        <section className="min-w-0 bg-field px-5 py-8 sideways:py-4 sm:px-8">
          <h1 ref={heading} tabIndex={-1} className="text-xl leading-snug font-bold outline-none">
            <span lang="en" className="block text-4xl break-words">
              {word.headword}
            </span>
            <span className="mt-3 block">書裡沒有這個字，猜猜看是什麼意思？</span>
          </h1>
          <p lang="en" className="mt-5 text-lg leading-relaxed">
            <Highlighted example={sentence} />
          </p>
          {!chosen && !showsParts && (
            <RevealButton className="mt-2" onClick={() => setShowsParts(true)}>
              猜不出來，看拆開的部分
            </RevealButton>
          )}
          {!chosen && showsParts && (
            <div className="mt-5">
              <WordParts parts={word.parts} headword={word.headword} />
            </div>
          )}
        </section>
        <ul className="grid content-start gap-3 px-5 py-6 sideways:grid-cols-[minmax(0,1fr)] sideways:gap-2 sideways:py-3 sm:px-8">
          {shown.map((meaning, index) => (
            <li key={meaning}>
              {chosen ? (
                <div className={cn('flex min-h-14 items-center gap-3 rounded-md border px-5 py-3 text-lg', meaning === answer && 'border-2 border-foreground font-bold', meaning === chosen && !isRight && 'border-destructive')}>
                  <span className="min-w-0 flex-1">{meaning}</span>
                  {meaning === answer && <Check aria-label="正確答案" className="size-6 shrink-0" />}
                  {meaning === chosen && !isRight && <X aria-label="你選的" className="size-6 shrink-0 text-destructive" />}
                </div>
              ) : (
                <Button variant="outline" className="h-auto min-h-14 w-full justify-start px-5 py-3 sideways:min-h-12 sideways:py-2 text-left text-lg whitespace-normal" onClick={unlessDoubleTap(() => onChosen(meaning))}>
                  <KeyHint>{index + 1}</KeyHint>
                  {meaning}
                </Button>
              )}
            </li>
          ))}
        </ul>
        {chosen && (
          <div className="col-span-full space-y-5 px-5 pb-7 sideways:pt-4 sm:px-8">
            <Verdict isRight={isRight}>
              {isRight ? '猜對了' : '沒猜對，等一下再問一次'}
            </Verdict>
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
