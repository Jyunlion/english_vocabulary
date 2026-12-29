import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { FoldSummary } from '@/components/fold-summary'
import { KeptDetails } from '@/components/kept-details'
import { Highlighted } from '@/components/word/highlighted'
import { KeepSentenceButton } from '@/components/word/keep-sentence-button'
import { PlayButton } from '@/components/word/play-button'
import { ReadAloudButton } from '@/components/word/read-aloud-button'
import { fromStudy } from '@/features/book/api'
import { OtherStories } from '@/features/book/other-stories'
import { keepCardOpen } from '@/features/study/kept-session'
import type { Marked, Word } from '@/lib/book'
import { useGlosses } from '@/lib/glosses'
import { excerptWithTranslation } from '@/lib/matched-sentences'
import type { Passage } from '@/lib/sense-here'
import { sampleAround } from '@/lib/sentence-sample'
import type { ClipPlayer } from '@/lib/use-clip-player'
import { cn } from '@/lib/utils'

type Sentence = { key: string; shown: Marked; passage: Passage; translation?: string; listen?: ReactNode; keptFrom?: string; source?: { readingId: number; label: string; title: string; focus: string } }

type Props = { word: Word; player: ClipPlayer; newSentence?: Word['newSentence']; isDense: boolean; onLookup: (plainWord: string, passage: Passage) => void }

function sentencesOf({ word, player, newSentence }: Omit<Props, 'isDense' | 'onLookup'>, pathname: string): Sentence[] {
  const { headword, story, examples, track, ownSentences = [] } = word
  const readAloud = (text: string) => <ReadAloudButton text={text} isIconOnly onStart={player.stop} />
  return [
    ...(newSentence ? [{ key: 'new', shown: newSentence, passage: newSentence, translation: newSentence.translation, listen: readAloud(newSentence.text), keptFrom: headword }] : []),
    ...examples.map((example, index) => ({
      key: `example ${index}`,
      shown: example,
      passage: example,
      translation: example.translation,
      listen: <PlayButton player={player} track={track} clip={example.audio} label={`播放例句 ${index + 1}`} />,
      keptFrom: headword,
    })),
    ...(story ? [storySentence(story, readAloud)] : []),
    ...ownSentences
      .filter(({ readingId }) => pathname !== `/readings/${readingId}`)
      .map((sentence) => ({ key: `own ${sentence.readingId}`, shown: sentence, passage: sentence, source: { readingId: sentence.readingId, label: '你貼的文章：', title: sentence.title, focus: sentence.focus[0] } })),
  ]
}

function storySentence(story: NonNullable<Word['story']>, readAloud: (text: string) => ReactNode): Sentence {
  const { text, translation } = excerptWithTranslation(story.text, { text: story.paragraphText ?? story.text, translation: story.paragraphTranslation })
  return {
    key: 'story',
    shown: { text, focus: story.focus },
    passage: { text: story.text, translation: story.paragraphTranslation, senses: story.senses },
    translation,
    listen: readAloud(text),
    keptFrom: story.title,
    source: { readingId: story.readingId, label: story.isEpisode ? '讀過的連載小說：' : '延伸短文：', title: story.title, focus: story.focus[0] },
  }
}

export function WordSentences({ word, player, newSentence, isDense, onLookup }: Props) {
  const { pathname } = useLocation()
  const isStudying = pathname === '/study'
  const [first, ...others] = sentencesOf({ word, player, newSentence }, pathname)
  const otherStories = isStudying ? [] : (word.storyIds ?? []).filter((id) => id !== word.story?.readingId && pathname !== `/readings/${id}`)
  const show = (sentence: Sentence) => <SentenceLine key={sentence.key} sentence={sentence} wordId={word.id} isDense={isDense} isStudying={isStudying} onLookup={onLookup} />
  if (!first && otherStories.length === 0) return null
  return (
    <div>
      {first && <ul>{show(first)}</ul>}
      {others.length > 0 && (
        <KeptDetails
          name={`sentences ${word.id}`}
          className="group/sentences"
          summary={
            <FoldSummary className="w-full min-w-0 gap-2">
              <span className="shrink-0">還有 {others.length} 句</span>
              <span lang="en" className="min-w-0 truncate font-normal group-open/sentences:invisible">
                {sampleAround(others[0].shown)}
              </span>
            </FoldSummary>
          }
        >
          <ul className={cn('pt-1 pb-3', isDense ? 'space-y-3' : 'space-y-4')}>{others.map(show)}</ul>
        </KeptDetails>
      )}
      {otherStories.length > 0 && <OtherStories ids={otherStories} />}
    </div>
  )
}

type SentenceLineProps = { sentence: Sentence; wordId: number; isDense: boolean; isStudying: boolean; onLookup: Props['onLookup'] }

function SentenceLine({ sentence: { shown, passage, translation, listen, keptFrom, source }, wordId, isDense, isStudying, onLookup }: SentenceLineProps) {
  const glosses = useGlosses()
  return (
    <li className="reveals flex items-start gap-1">
      <div className="min-w-0 flex-1">
        <p lang="en" className={cn('leading-relaxed whitespace-pre-line', !isDense && 'text-lg')}>
          <Highlighted example={shown} glosses={glosses} onLookup={(plainWord) => onLookup(plainWord, passage)} />
        </p>
        {translation && <p className="mt-0.5 leading-relaxed whitespace-pre-line text-muted-foreground">{translation}</p>}
        {source && (
          <Link
            to={`/readings/${source.readingId}`}
            state={{ ...(isStudying && fromStudy), focus: source.focus }}
            onClick={() => isStudying && keepCardOpen(wordId)}
            className="inline-block min-h-11 py-2.5 text-muted-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {source.label}
            <span lang="en">{source.title}</span>
          </Link>
        )}
      </div>
      <div className="-my-1.5 flex shrink-0 flex-col sm:flex-row-reverse">
        {listen}
        {keptFrom && translation && <KeepSentenceButton isSecondary sentence={{ text: shown.text, translation, source: keptFrom }} />}
      </div>
    </li>
  )
}
