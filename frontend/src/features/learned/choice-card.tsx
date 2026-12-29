import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { RevealButton } from '@/components/reveal-button'
import { KeyHint } from '@/components/key-hint'
import { Button } from '@/components/ui/button'
import { AffixExplanation } from '@/components/word/affix-detail'
import { Highlighted } from '@/components/word/highlighted'
import { RelatedOrigin } from '@/components/word/related-prompt'
import { WordParts } from '@/components/word/word-parts'
import type { StudiedWord } from '@/features/book/api'
import { BlankedSentence } from '@/components/word/sentence-prompt'
import { allMeanings, withoutSpellings, type Example, type Option, type Word } from '@/lib/book'
import { useDoubleTapGuard } from '@/lib/use-double-tap'
import { cn } from '@/lib/utils'
import { shuffled } from './kept-practice'
import { useChoiceCard } from './use-choice-card'
import { SpokenRightAnswer } from './right-answer'
import { Verdict } from './verdict'

type Origin = NonNullable<Word['relatedTo']>
type ChoiceCardProps = { word: StudiedWord; origin?: Origin; sentence?: Word['newSentence']; options: Option[]; chosen: string | null; onChosen: (term: string) => void; onAnswered: (isRight: boolean) => void }

export function ChoiceCard({ word, origin, sentence, options, chosen, onChosen, onAnswered }: ChoiceCardProps) {
  const [shown] = useState(() => shuffled(options))
  const [showsTranslation, setShowsTranslation] = useState(false)
  const relation = origin && origin.relation !== 'derivative' ? origin : null
  const asksTerm = Boolean(sentence || relation)
  const isRight = chosen === word.headword
  const heading = useChoiceCard({ terms: shown.map(({ term }) => term), chosen, onChosen, onNext: () => onAnswered(isRight) })
  const unlessDoubleTap = useDoubleTapGuard(chosen)

  return (
    <>
      <div className="flex-1 sideways:grid sideways:grid-cols-2 sideways:content-start">
        <section className="min-w-0 bg-field px-5 py-8 sideways:py-4 sm:px-8">
          {sentence && (
            <div className="mb-6">
              <BlankedSentence example={sentence} />
              {showsTranslation && <p className="mt-3 text-lg">{sentence.translation}</p>}
            </div>
          )}
          {relation?.example && (
            <p lang="en" className="mb-6 text-lg leading-relaxed">
              <Highlighted example={relation.example} />
            </p>
          )}
          <h1 ref={heading} tabIndex={-1} className="text-xl leading-snug font-bold outline-none">
            {sentence ? (
              '空格裡是哪一個單字？'
            ) : relation ? (
              <>
                和 <span lang="en">{relation.headword}</span> 意思最{relation.relation === 'synonym' ? '接近' : '相反'}的是哪一個？
              </>
            ) : (
              <>
                <span lang="en" className="block text-4xl break-words">
                  {word.headword}
                </span>
                <span className="mt-3 block">是什麼意思？</span>
              </>
            )}
          </h1>
          {sentence && !showsTranslation && !chosen && (
            <RevealButton className="mt-2" onClick={() => setShowsTranslation(true)}>
              看句子的中文
            </RevealButton>
          )}
        </section>
        <ul className="grid content-start gap-3 px-5 py-6 sideways:grid-cols-[minmax(0,1fr)] sideways:gap-2 sideways:py-3 sm:px-8">
          {shown.map(({ term, meaning }, index) => (
            <li key={term}>
              {chosen ? (
                <AnsweredOption term={term} meaning={sentence && term === word.headword ? allMeanings(word.senses) : meaning} isAnswer={term === word.headword} isChosen={term === chosen} />
              ) : (
                <Button variant="outline" className="h-auto min-h-14 w-full justify-start px-5 py-3 sideways:min-h-12 sideways:py-2 text-left text-lg whitespace-normal" lang={asksTerm ? 'en' : undefined} onClick={unlessDoubleTap(() => onChosen(term))}>
                  <KeyHint>{index + 1}</KeyHint>
                  {asksTerm ? term : withoutSpellings(meaning)}
                </Button>
              )}
            </li>
          ))}
        </ul>
        {chosen && (
          <div className="col-span-full px-5 pb-7 sideways:pt-4 sm:px-8">
            <Verdict isRight={isRight} className="mb-3">
              {isRight ? '答對了' : '答錯了，等一下再問一次'}
            </Verdict>
            {!isRight && <SpokenRightAnswer term={word.headword} />}
            {origin ? <RelatedOrigin term={word.headword} origin={origin} /> : <Explanation word={word} example={sentence ?? word.examples.at(0)} />}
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

type ExplanationProps = { word: StudiedWord; example?: Pick<Example, 'text' | 'translation' | 'focus'> }

function Explanation({ word: { parts, headword, origin, listedAffix }, example }: ExplanationProps) {
  if (listedAffix) return <AffixExplanation affix={listedAffix} />
  return (
    <div className="space-y-5 pt-2">
      <WordParts parts={parts} headword={headword} />
      {origin && <p className="leading-relaxed">{origin}</p>}
      {example && (
        <div>
          <p lang="en" className="text-lg leading-relaxed">
            <Highlighted example={example} />
          </p>
          <p className="mt-1 text-muted-foreground">{example.translation}</p>
        </div>
      )}
    </div>
  )
}

type AnsweredOptionProps = Option & { isAnswer: boolean; isChosen: boolean }

export function AnsweredOption({ term, meaning, isAnswer, isChosen }: AnsweredOptionProps) {
  return (
    <div className={cn('flex min-h-14 items-center gap-3 rounded-md border px-5 py-3 text-lg', isAnswer && 'border-2 border-foreground font-bold', isChosen && !isAnswer && 'border-destructive')}>
      <span className="min-w-0 flex-1">
        <span lang="en" className="mr-3 break-words">
          {term}
        </span>
        <span className="text-base font-normal">{meaning}</span>
      </span>
      {isAnswer && <Check aria-label="正確答案" className="size-6 shrink-0" />}
      {isChosen && !isAnswer && <X aria-label="你選的" className="size-6 shrink-0 text-destructive" />}
    </div>
  )
}
