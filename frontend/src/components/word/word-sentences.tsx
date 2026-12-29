import type { ReactNode } from 'react'
import { useLocation } from 'react-router'
import { FoldSummary } from '@/components/fold-summary'
import { KeptDetails } from '@/components/kept-details'
import { PlayButton } from '@/components/word/play-button'
import { ReadAloudButton } from '@/components/word/read-aloud-button'
import { SentenceLine, type Sentence } from '@/components/word/sentence-line'
import { OtherStories } from '@/features/book/other-stories'
import type { Word } from '@/lib/book'
import { studyDay } from '@/lib/kept-today'
import { excerptWithTranslation } from '@/lib/matched-sentences'
import type { Passage } from '@/lib/sense-here'
import type { ClipPlayer } from '@/lib/use-clip-player'
import { cn } from '@/lib/utils'

type Props = { word: Word; player: ClipPlayer; newSentence?: Word['newSentence']; isDense: boolean; onLookup: (plainWord: string, passage: Passage) => void; children: ReactNode }

function sentencesOf({ word, player, newSentence }: Omit<Props, 'isDense' | 'onLookup' | 'children'>, pathname: string): Sentence[] {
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

export function WordSentences({ word, player, newSentence, isDense, onLookup, children }: Props) {
  const { pathname } = useLocation()
  const isStudying = pathname === '/study'
  const [first, ...others] = sentencesOf({ word, player, newSentence }, pathname)
  const otherStories = isStudying ? [] : (word.storyIds ?? []).filter((id) => id !== word.story?.readingId && pathname !== `/readings/${id}`)
  const show = (sentence: Sentence) => <SentenceLine key={sentence.key} sentence={sentence} cardId={word.id} isDense={isDense} stressesPhrase={!word.pattern && !word.collocation} onLookup={onLookup} />
  return (
    <>
      {first && <ul>{show(first)}</ul>}
      {children}
      {others.length > 0 && (
        <KeptDetails
          name={`sentences ${word.id}`}
          keptFor={isStudying ? studyDay() : undefined}
          className="group/sentences"
          summary={
            <FoldSummary className="w-full min-w-0 gap-2">
              <span className="shrink-0">還有 {others.length} 句</span>
              <span lang={others[0].translation ? undefined : 'en'} className="min-w-0 truncate font-normal group-open/sentences:invisible">
                {others[0].translation ?? others[0].shown.text}
              </span>
            </FoldSummary>
          }
        >
          <ul className={cn('pt-1 pb-3', isDense ? 'space-y-3' : 'space-y-4')}>{others.map(show)}</ul>
        </KeptDetails>
      )}
      {otherStories.length > 0 && <OtherStories ids={otherStories} />}
    </>
  )
}
