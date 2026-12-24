import { useEffect, useRef, useState } from 'react'
import { Check, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AffixExplanation } from '@/components/word/affix-detail'
import { Highlighted } from '@/components/word/highlighted'
import { RelatedOrigin } from '@/components/word/related-prompt'
import { WordParts } from '@/components/word/word-parts'
import type { StudiedWord } from '@/features/book/api'
import { BlankedSentence } from '@/components/word/sentence-prompt'
import type { Example, Option, Word } from '@/lib/book'
import { cn } from '@/lib/utils'
import { shuffled } from './kept-practice'

type Origin = NonNullable<Word['relatedTo']>
type ChoiceCardProps = { word: StudiedWord; origin?: Origin; sentence?: Word['newSentence']; options: Option[]; chosen: string | null; onChosen: (term: string) => void; onAnswered: (isRight: boolean) => void }

export function ChoiceCard({ word, origin, sentence, options, chosen, onChosen, onAnswered }: ChoiceCardProps) {
  const [shown] = useState(() => shuffled(options))
  const heading = useRef<HTMLHeadingElement>(null)
  const [showsTranslation, setShowsTranslation] = useState(false)
  const relation = origin && origin.relation !== 'derivative' ? origin : null
  const asksTerm = Boolean(sentence || relation)
  const isRight = chosen === word.headword

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [])

  useEffect(() => {
    if (chosen) window.scrollTo(0, document.documentElement.scrollHeight)
  }, [chosen])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      const option = shown[Number(event.key) - 1]
      if (!chosen && option) onChosen(option.term)
      if (chosen && event.key === ' ' && !(event.target instanceof HTMLElement && event.target.closest('button, a, summary'))) {
        event.preventDefault()
        onAnswered(isRight)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  return (
    <>
      <div className="flex-1">
        <section className="bg-field px-5 py-8 sm:px-8">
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
            <Button variant="ghost" className="mt-2 -ml-4 h-11 text-base text-muted-foreground" onClick={() => setShowsTranslation(true)}>
              看句子的中文
            </Button>
          )}
        </section>
        <ul className="grid gap-3 px-5 py-6 sm:px-8">
          {shown.map(({ term, meaning }) => (
            <li key={term}>
              {chosen ? (
                <AnsweredOption term={term} meaning={sentence && term === word.headword ? word.senses.map((sense) => sense.meaning).join('；') : meaning} isAnswer={term === word.headword} isChosen={term === chosen} />
              ) : (
                <Button variant="outline" className="h-auto min-h-14 w-full justify-start px-5 py-3 text-left text-lg whitespace-normal" lang={asksTerm ? 'en' : undefined} onClick={() => onChosen(term)}>
                  {asksTerm ? term : meaning}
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
            {origin ? <RelatedOrigin term={word.headword} origin={origin} /> : <Explanation word={word} example={sentence ?? word.examples.at(0)} />}
          </div>
        )}
      </div>
      {chosen && (
        <footer className="sticky bottom-0 bg-background px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-8">
          <Button className="h-14 w-full text-lg" onClick={() => onAnswered(isRight)}>
            下一個
          </Button>
        </footer>
      )}
    </>
  )
}

type ExplanationProps = { word: StudiedWord; example?: Pick<Example, 'text' | 'translation' | 'focus'> }

function Explanation({ word: { parts, headword, listedAffix }, example }: ExplanationProps) {
  if (listedAffix) return <AffixExplanation affix={listedAffix} />
  return (
    <div className="space-y-5 pt-2">
      <WordParts parts={parts} headword={headword} />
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
