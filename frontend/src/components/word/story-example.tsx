import type { ComponentProps } from 'react'
import { Link } from 'react-router'
import { Highlighted } from '@/components/word/highlighted'
import { KeepSentenceButton } from '@/components/word/keep-sentence-button'
import { ReadAloudButton } from '@/components/word/read-aloud-button'
import { fromStudy } from '@/features/book/api'
import { keepCardOpen } from '@/features/study/kept-session'
import type { Word } from '@/lib/book'
import { excerptWithTranslation } from '@/lib/matched-sentences'

type Props = Pick<ComponentProps<typeof Highlighted>, 'glosses' | 'onLookup'> & { word: Word; story: NonNullable<Word['story']>; onReadAloud: () => void; isStudying: boolean }

export function StoryExample({ word, story, glosses, onLookup, onReadAloud, isStudying }: Props) {
  const { text, translation } = excerptWithTranslation(story.text, { text: story.paragraphText ?? story.text, translation: story.paragraphTranslation })
  return (
    <li className="reveals flex items-start gap-1">
      <div className="min-w-0 flex-1">
        <p lang="en" className="text-lg leading-relaxed">
          <Highlighted example={{ text, focus: story.focus }} glosses={glosses} onLookup={onLookup} />
        </p>
        <p className="mt-1 leading-relaxed text-muted-foreground">{translation}</p>
        <Link
          to={`/readings/${story.readingId}`}
          state={{ ...(isStudying && fromStudy), focus: story.focus[0] }}
          onClick={() => isStudying && keepCardOpen(word.id)}
          className="inline-block min-h-11 py-2.5 text-muted-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {story.isEpisode ? '讀過的連載小說：' : '延伸短文：'}
          <span lang="en">{story.title}</span>
        </Link>
      </div>
      <div className="-mt-1.5 flex shrink-0 flex-col sm:flex-row-reverse">
        <ReadAloudButton text={text} isIconOnly onStart={onReadAloud} />
        <KeepSentenceButton isSecondary sentence={{ text, translation, source: story.title }} />
      </div>
    </li>
  )
}
