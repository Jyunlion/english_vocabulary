import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Highlighted } from '@/components/word/highlighted'
import { KeepSentenceButton } from '@/components/word/keep-sentence-button'
import { PlayButton } from '@/components/word/play-button'
import { ReadAloudButton } from '@/components/word/read-aloud-button'
import { WordFamilies } from '@/components/word/word-families'
import { WordGloss } from '@/components/word/word-gloss'
import { WordNote } from '@/components/word/word-note'
import { fromStudy } from '@/features/book/api'
import { OtherStories } from '@/features/book/other-stories'
import { keepCardOpen } from '@/features/study/kept-session'
import { groupRelated, relationLabel, withoutRepeats, type Word } from '@/lib/book'
import { meaningOf, useGlosses } from '@/lib/glosses'
import type { Passage } from '@/lib/sense-here'
import type { ClipPlayer } from '@/lib/use-clip-player'
import { useWordNote } from '@/lib/use-word-note'

type Props = { word: Word; player: ClipPlayer; showsMeaning?: boolean; newSentence?: Word['newSentence']; daysForgotten?: number }

const hardToKeepDays = 3

export function WordDetail({ word, player, showsMeaning = true, newSentence, daysForgotten = 0 }: Props) {
  const [note, setNote] = useWordNote(word)
  const { pathname } = useLocation()
  const glosses = useGlosses()
  const [plain, setPlain] = useState<{ word: string; passage: Passage; meaning?: string } | null>(null)
  const ownSentences = word.ownSentences?.filter(({ readingId }) => pathname !== `/readings/${readingId}`)
  const related = groupRelated(word.related)
  const isStudying = pathname === '/study'
  const needsAnotherWay = !note && daysForgotten >= hardToKeepDays
  const lookUpIn = (passage: Passage) => (plainWord: string) => setPlain({ word: plainWord, passage })
  const phrases = [word.pattern, word.collocation].filter((pattern) => pattern != null)
  return (
    <div className="space-y-7">
      {(showsMeaning || word.origin) && (
        <div className="space-y-2">
          {showsMeaning && <Meaning senses={word.senses} />}
          {word.origin && <p className="leading-relaxed">{word.origin}</p>}
        </div>
      )}
      {phrases.length > 0 && (
        <ul className="space-y-1">
          {phrases.map(({ phrase, meaning }) => (
            <li key={phrase}>
              <span className="mr-2 text-muted-foreground">常用搭配</span>
              <span lang="en" className="mr-2 font-bold">
                {phrase}
              </span>
              {meaning}
            </li>
          ))}
        </ul>
      )}
      {word.usageNote && (
        <p className="leading-relaxed">
          <span className="mr-2 text-muted-foreground">用的時候</span>
          {word.usageNote}
        </p>
      )}
      {note && <WordNote note={note} onSave={setNote} />}
      {needsAnotherWay && (
        <section aria-label="換個方法記">
          <p className="leading-relaxed">這個單字以前有 {daysForgotten} 天忘過。換個方法記：寫下你聯想到的畫面、諧音，或在哪裡看過它。</p>
          <WordNote note="" onSave={setNote} />
        </section>
      )}
      <ul className="space-y-5">
        {newSentence && (
          <li>
            <p lang="en" className="text-lg leading-relaxed">
              <Highlighted example={newSentence} glosses={glosses} onLookup={lookUpIn(newSentence)} />
            </p>
            <p className="mt-1 leading-relaxed text-muted-foreground">{newSentence.translation}</p>
            <div className="flex items-center gap-1">
              <ReadAloudButton text={newSentence.text} onStart={player.stop} />
              <KeepSentenceButton sentence={{ text: newSentence.text, translation: newSentence.translation, source: word.headword }} />
            </div>
          </li>
        )}
        {word.examples.map((example, index) => (
          <li key={index} className="flex items-start gap-1">
            <div className="min-w-0 flex-1">
              <p lang="en" className="text-lg leading-relaxed whitespace-pre-line">
                <Highlighted example={example} glosses={glosses} onLookup={lookUpIn(example)} />
              </p>
              <p className="mt-1 leading-relaxed whitespace-pre-line text-muted-foreground">{example.translation}</p>
            </div>
            <div className="-mt-1.5 flex shrink-0 flex-col">
              <PlayButton player={player} track={word.track} clip={example.audio} label={`播放例句 ${index + 1}`} />
              <KeepSentenceButton sentence={{ text: example.text, translation: example.translation, source: word.headword }} />
            </div>
          </li>
        ))}
        {word.story && (
          <li>
            <p lang="en" className="text-lg leading-relaxed">
              <Highlighted example={word.story} glosses={glosses} onLookup={lookUpIn({ text: word.story.text, translation: word.story.paragraphTranslation, senses: word.story.senses })} />
            </p>
            <Link
              to={`/readings/${word.story.readingId}`}
              state={{ ...(isStudying && fromStudy), focus: word.story.focus[0] }}
              onClick={() => isStudying && keepCardOpen(word.id)}
              className="inline-block min-h-11 py-2.5 text-muted-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              {word.story.isEpisode ? '讀過的連載小說：' : '延伸短文：'}
              <span lang="en">{word.story.title}</span>
            </Link>
            <details>
              <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center text-muted-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                看這一段的中文
              </summary>
              <p className="pb-2 leading-relaxed text-muted-foreground">{word.story.paragraphTranslation}</p>
            </details>
          </li>
        )}
        {!isStudying && word.storyIds && <OtherStories ids={word.storyIds.filter((id) => id !== word.story?.readingId && pathname !== `/readings/${id}`)} />}
        {ownSentences?.map((sentence) => (
          <li key={sentence.readingId}>
            <p lang="en" className="text-lg leading-relaxed">
              <Highlighted example={sentence} glosses={glosses} onLookup={lookUpIn(sentence)} />
            </p>
            <Link
              to={`/readings/${sentence.readingId}`}
              state={{ ...(isStudying && fromStudy), focus: sentence.focus[0] }}
              onClick={() => isStudying && keepCardOpen(word.id)}
              className="inline-flex min-h-11 items-center text-muted-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              你貼的文章：{sentence.title}
            </Link>
          </li>
        ))}
      </ul>
      {related.length > 0 && (
        <ul className="space-y-1">
          {related.map(({ relation, term, senses }) => (
            <li key={`${relation}-${term}`}>
              <span className="mr-2 text-muted-foreground">{relationLabel[relation]}</span>
              <button
                type="button"
                lang="en"
                className="mr-2 font-bold underline decoration-dotted underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                onClick={() => setPlain({ word: term, passage: { text: '' }, meaning: senses.map(({ meaning }) => meaning).filter(Boolean).join('；') })}
              >
                {term}
              </button>
              {senses.map((sense, index) => (
                <span key={index} className="mr-3">
                  <PartOfSpeech value={sense.partOfSpeech} />
                  {sense.meaning || meaningOf(glosses, term)}
                </span>
              ))}
            </li>
          ))}
        </ul>
      )}
      {word.nearSynonym && (
        <section>
          <h2 className="text-muted-foreground">意思相近或相關的</h2>
          <ul className="mt-1 space-y-2">
            {[{ headword: word.headword, meaning: '', difference: word.nearSynonym.difference }, ...word.nearSynonym.others].map(({ headword, meaning, difference }) => (
              <li key={headword}>
                <span lang="en" className="mr-2 font-bold">
                  {headword}
                </span>
                {meaning && <span className="mr-2 text-muted-foreground">{withoutRepeats(meaning)}</span>}
                <span className="block">{difference}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {word.mixUps && word.mixUps.length > 0 && (
        <section>
          <h2 className="text-muted-foreground">拼法很像，怎麼分</h2>
          <ul className="mt-1 space-y-2">
            {word.mixUps.map(({ tip, others }) => (
              <li key={tip}>
                {others.map(({ headword, meaning }) => (
                  <span key={headword} className="mr-4">
                    <span lang="en" className="mr-2 font-bold">
                      {headword}
                    </span>
                    <span className="text-muted-foreground">{withoutRepeats(meaning)}</span>
                  </span>
                ))}
                <span className="block">{tip}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!note && !needsAnotherWay && <WordNote note="" onSave={setNote} />}
      <WordFamilies word={word} />
      {plain && <WordGloss {...plain} meaning={plain.meaning || meaningOf(glosses, plain.word)} onClose={() => setPlain(null)} />}
    </div>
  )
}

export function Meaning({ senses }: { senses: Word['senses'] }) {
  return (
    <ul className="space-y-1 text-xl font-bold">
      {senses.map((sense, index) => (
        <li key={index}>
          <PartOfSpeech value={sense.partOfSpeech} />
          {sense.meaning}
        </li>
      ))}
    </ul>
  )
}

function PartOfSpeech({ value }: { value: string }) {
  if (!value) return null
  return <span className="mr-2 text-base font-normal text-muted-foreground">{value}</span>
}
