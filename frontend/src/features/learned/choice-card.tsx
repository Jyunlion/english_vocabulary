import { useState } from 'react'
import { AffixExplanation } from '@/components/word/affix-detail'
import { Highlighted } from '@/components/word/highlighted'
import { ReadAloudButton } from '@/components/word/read-aloud-button'
import { RelatedOrigin } from '@/components/word/related-prompt'
import { WordParts } from '@/components/word/word-parts'
import type { StudiedWord } from '@/features/book/api'
import { BlankedSentence } from '@/components/word/sentence-prompt'
import { allMeanings, partsGist, withoutSpellings, type Option, type Word } from '@/lib/book'
import { ChoiceStage } from './choice-stage'
import { shuffled } from './kept-practice'
import { KeptTranslation } from './kept-translation'
import { AnswerOption, OptionList, OptionNotes, QuestionLine, SentenceHint } from './question-stage'
import { SpokenQuestion } from './spoken-question'
import { useChoiceCard } from './use-choice-card'
import { SpokenRightAnswer } from './right-answer'
import { KeyPiece, Verdict } from './verdict'

type Origin = NonNullable<Word['relatedTo']>
type ChoiceCardProps = { word: StudiedWord; origin?: Origin; sentence?: Word['newSentence']; options: Option[]; chosen: string | null; onChosen: (term: string, isRight: boolean) => void; onAnswered: (isRight: boolean) => void }

export function ChoiceCard({ word, origin, sentence, options, chosen, onChosen, onAnswered }: ChoiceCardProps) {
  const [shown] = useState(() => shuffled(options))
  const [showsTranslation, setShowsTranslation] = useState(false)
  const relation = origin && origin.relation !== 'derivative' ? origin : null
  const asksTerm = Boolean(sentence || relation)
  const isRight = chosen === word.headword
  const answerMeaning = shown.find(({ term }) => term === word.headword)?.meaning
  const terms = shown.map(({ term }) => term)
  const choose = (term: string) => onChosen(term, term === word.headword)
  const next = () => onAnswered(isRight)
  const heading = useChoiceCard({ terms, chosen, onChosen: choose, onNext: next })

  return (
    <ChoiceStage
      question={
        <>
          {sentence && <BlankedSentence example={sentence} candidates={terms} isFilled={chosen !== null} />}
          {relation?.example && (
            <p lang="en" className="mb-6 text-xl leading-relaxed sideways:mb-3">
              <Highlighted example={relation.example} />
            </p>
          )}
          {asksTerm ? (
            <h1 ref={heading} tabIndex={-1} className="outline-none">
              {relation ? (
                <span className="block text-2xl leading-snug font-bold text-balance">
                  和 <span lang="en">{relation.headword}</span> 意思最{relation.relation === 'synonym' ? '接近' : '相反'}的是哪一個？
                </span>
              ) : (
                <QuestionLine>空格裡是哪一個單字？</QuestionLine>
              )}
            </h1>
          ) : (
            <SpokenQuestion ref={heading} word={word}>
              是什麼意思？
            </SpokenQuestion>
          )}
          {sentence && <SentenceHint sentence={{ text: sentence.text, translation: sentence.translation, source: word.headword }} isShown={showsTranslation} isAnswered={chosen !== null} onShown={() => setShowsTranslation(true)} />}
        </>
      }
      answers={
        <OptionList terms={terms}>
          {(term, index) => {
            const { meaning } = shown[index]
            const result = chosen === null ? null : { isAnswer: term === word.headword, isChosen: term === chosen }
            return (
              <AnswerOption index={index} lang={asksTerm ? 'en' : undefined} note={asksTerm ? meaning : term} noteLang={asksTerm ? undefined : 'en'} result={result} onChosen={() => choose(term)}>
                {asksTerm ? term : withoutSpellings(meaning)}
              </AnswerOption>
            )
          }}
        </OptionList>
      }
      explanation={
        chosen ? (
          <>
            <Verdict isRight={isRight} className="mb-2">
              {isRight ? '答對了' : '答錯了，等一下再問一次'}
            </Verdict>
            {!isRight && <SpokenRightAnswer term={word.headword} />}
            <KeyPiece>{origin ? <RelatedOrigin origin={origin}>{asksTerm && <ReadAloudButton text={word.headword} label="聽發音" />}</RelatedOrigin> : <Explanation word={word} />}</KeyPiece>
            {!sentence && !origin && <AnsweredExample word={word} />}
            {sentence && !showsTranslation && <p className="mt-3">{sentence.translation}</p>}
            {sentence && allMeanings(word.senses) !== answerMeaning && (
              <p className="mt-3 text-lg">
                <strong lang="en" className="mr-3">
                  {word.headword}
                </strong>
                {allMeanings(word.senses)}
              </p>
            )}
            <OptionNotes notes={shown.map(({ term, meaning }) => (asksTerm ? { term, note: meaning } : { term: withoutSpellings(meaning), note: term }))} termLang={asksTerm ? 'en' : undefined} noteLang={asksTerm ? undefined : 'en'} />
          </>
        ) : null
      }
      isRight={chosen === null ? null : isRight}
      gist={gistOf(word)}
      onNext={next}
    />
  )
}

function gistOf({ parts, relatedTo, listedAffix }: StudiedWord) {
  if (!listedAffix) return partsGist(relatedTo?.parts ?? parts)
  const { headword, parts: sampleParts } = listedAffix.sample
  return [headword, partsGist(sampleParts)].filter(Boolean).join('：')
}

function Explanation({ word: { parts, headword, origin, listedAffix } }: { word: StudiedWord }) {
  if (listedAffix) return <AffixExplanation affix={listedAffix} />
  return (
    <div className="space-y-4 empty:hidden">
      <WordParts parts={parts} headword={headword} />
      {origin && <p className="leading-relaxed">{origin}</p>}
    </div>
  )
}

function AnsweredExample({ word: { headword, examples } }: { word: StudiedWord }) {
  const example = examples.at(0)
  if (!example) return null
  return (
    <div className="mt-4">
      <p lang="en" className="text-lg leading-relaxed">
        <Highlighted example={example} />
      </p>
      <KeptTranslation sentence={{ text: example.text, translation: example.translation, source: headword }} className="mt-1" />
    </div>
  )
}
