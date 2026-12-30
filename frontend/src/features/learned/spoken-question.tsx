import type { Ref } from 'react'
import { fittingHeadword } from '@/components/word/headword-size'
import { PlayButton } from '@/components/word/play-button'
import { ReadAloudButton } from '@/components/word/read-aloud-button'
import type { StudiedWord } from '@/features/book/api'
import { useClipPlayer } from '@/lib/use-clip-player'
import { canReadAloud } from '@/lib/use-read-aloud'
import { cn } from '@/lib/utils'
import { QuestionLine } from './question-stage'

type SpokenQuestionProps = { ref: Ref<HTMLHeadingElement>; word: StudiedWord; tag?: string; children: string }

export function SpokenQuestion({ ref, word: { headword, track, audio, relatedTo, beyond }, tag, children }: SpokenQuestionProps) {
  const player = useClipPlayer()
  const isReadByDevice = !audio && canReadAloud && Boolean(relatedTo || beyond)
  const spelling = fittingHeadword(headword, 'front')
  return (
    <>
      <div className="relative">
        <h1 ref={ref} tabIndex={-1} className="outline-none">
          <span lang="en" style={spelling.style} className={cn('block compact:[--largest:9dvh]', spelling.className)}>
            {headword}
          </span>
          <QuestionLine tag={tag} className={audio || isReadByDevice ? 'pl-9' : undefined}>
            {children}
          </QuestionLine>
        </h1>
        <div className="absolute -bottom-2 -left-3">
          <PlayButton player={player} track={track} clip={audio} label="播放發音" />
          {isReadByDevice && <ReadAloudButton text={headword} label="播放發音" isIconOnly />}
        </div>
      </div>
      {player.failure && (
        <p role="alert" className="mt-3 text-destructive">
          {player.failure}
        </p>
      )}
    </>
  )
}
