import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { RevealButton } from '@/components/reveal-button'
import { AffixExplanation } from '@/components/word/affix-detail'
import { fittingHeadword } from '@/components/word/headword-size'
import { Highlighted } from '@/components/word/highlighted'
import { RelatedOrigin } from '@/components/word/related-prompt'
import { WordParts } from '@/components/word/word-parts'
import type { StudiedWord } from '@/features/book/api'
import { BlankedSentence } from '@/components/word/sentence-prompt'
import { allMeanings, withoutSpellings, type Example, type Option, type Word } from '@/lib/book'
import { cn } from '@/lib/utils'
import { shuffled } from './kept-practice'
import { NextFooter, OptionButton, OptionList, QuestionLine, QuestionStage } from './question-stage'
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
  const { heading, stage, choose } = useChoiceCard({ terms: shown.map(({ term }) => term), chosen, onChosen, onNext: () => onAnswered(isRight) })
  const spelling = fittingHeadword(word.headword, chosen ? 'fitted' : 'front')

  return (
    <>
      <QuestionStage
        ref={stage}
        question={
          <>
            {sentence && <BlankedSentence example={sentence} />}
            {relation?.example && (
              <p lang="en" className="mb-6 text-xl leading-relaxed sideways:mb-3">
                <Highlighted example={relation.example} />
              </p>
            )}
            <h1 ref={heading} tabIndex={-1} className="outline-none">
              {sentence ? (
                <QuestionLine isAnswered={chosen !== null}>空格裡是哪一個單字？</QuestionLine>
              ) : relation ? (
                <span className="block text-2xl leading-snug font-bold text-balance">
                  和 <span lang="en">{relation.headword}</span> 意思最{relation.relation === 'synonym' ? '接近' : '相反'}的是哪一個？
                </span>
              ) : (
                <>
                  <span lang="en" data-opens="word" style={spelling.style} className={cn('block', spelling.className)}>
                    {word.headword}
                  </span>
                  <QuestionLine isAnswered={chosen !== null}>是什麼意思？</QuestionLine>
                </>
              )}
            </h1>
            {sentence && showsTranslation && <p className="mt-3 text-lg">{sentence.translation}</p>}
            {sentence && !showsTranslation && !chosen && (
              <RevealButton className="mt-1 self-start" onClick={() => setShowsTranslation(true)}>
                看句子的中文
              </RevealButton>
            )}
          </>
        }
        answers={
          <OptionList terms={shown.map(({ term }) => term)}>
            {(term, index) => {
              const { meaning } = shown[index]
              if (chosen) return <AnsweredOption term={term} meaning={sentence && term === word.headword ? allMeanings(word.senses) : meaning} isAnswer={term === word.headword} isChosen={term === chosen} />
              return (
                <OptionButton index={index} lang={asksTerm ? 'en' : undefined} onChosen={() => choose(term)}>
                  {asksTerm ? term : withoutSpellings(meaning)}
                </OptionButton>
              )
            }}
          </OptionList>
        }
        explanation={
          chosen ? (
            <>
              <Verdict isRight={isRight} className="mb-3">
                {isRight ? '答對了' : '答錯了，等一下再問一次'}
              </Verdict>
              {!isRight && <SpokenRightAnswer term={word.headword} />}
              {origin ? <RelatedOrigin term={word.headword} origin={origin} /> : <Explanation word={word} example={sentence ?? word.examples.at(0)} />}
            </>
          ) : undefined
        }
      />
      {chosen && <NextFooter onNext={() => onAnswered(isRight)} />}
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

type AnsweredOptionProps = { term?: string; meaning: string; isAnswer: boolean; isChosen: boolean }

export function AnsweredOption({ term, meaning, isAnswer, isChosen }: AnsweredOptionProps) {
  return (
    <div className={cn('flex min-h-14 items-center gap-3 rounded-md border bg-background px-5 py-3 text-lg short:min-h-12 short:py-2', isAnswer && 'border-2 border-foreground font-bold', isChosen && !isAnswer && 'border-destructive')}>
      <span className="min-w-0 flex-1">
        {term && (
          <span lang="en" className="mr-3 break-words">
            {term}
          </span>
        )}
        <span className={cn(term && 'text-base font-normal')}>{meaning}</span>
      </span>
      {isAnswer && <Check aria-label="正確答案" className="size-6 shrink-0" />}
      {isChosen && !isAnswer && <X aria-label="你選的" className="size-6 shrink-0 text-destructive" />}
    </div>
  )
}
