import { useState, type Ref } from 'react'
import { AutoPlayToggle } from '@/components/auto-play-toggle'
import { fittingHeadword, type HeadwordSize } from '@/components/word/headword-size'
import { PlayButton } from '@/components/word/play-button'
import { WordFrequency } from '@/components/word/word-frequency'
import { hasChosenAutoPlay, setAutoPlay } from '@/lib/auto-play'
import type { Word } from '@/lib/book'
import type { ClipPlayer } from '@/lib/use-clip-player'
import { cn } from '@/lib/utils'

type Props = { word: Word; player: ClipPlayer; ref?: Ref<HTMLHeadingElement>; offersAutoPlay?: boolean; size?: HeadwordSize }

export function WordHeading({ word, player, ref, offersAutoPlay = false, size }: Props) {
  const [isOffering, setIsOffering] = useState(false)
  const fitting = size && fittingHeadword(word.headword, size)

  function offerOnce() {
    if (!offersAutoPlay || hasChosenAutoPlay()) return
    setAutoPlay(false)
    setIsOffering(true)
  }

  return (
    <div>
      <h1
        ref={ref}
        tabIndex={-1}
        lang="en"
        data-opens="word"
        style={fitting?.style}
        className={cn('outline-none', fitting ? fitting.className : 'text-[clamp(1.75rem,11vw,4rem)] leading-none font-bold wrap-anywhere hyphens-auto sideways:text-3xl')}
      >
        {word.headword}
      </h1>
      <div data-opens="sound" className="mt-3 flex flex-wrap items-center gap-1">
        <p className="text-lg">{word.pronunciations.map((ipa) => `[${ipa}]`).join(' ')}</p>
        <PlayButton player={player} track={word.track} clip={word.audio} label="播放發音" onPlay={offerOnce} />
        <WordFrequency word={word} />
      </div>
      {isOffering && <AutoPlayToggle />}
    </div>
  )
}
