import { useState, type Ref } from 'react'
import { AutoPlayToggle } from '@/components/auto-play-toggle'
import { PlayButton } from '@/components/word/play-button'
import { WordFrequency } from '@/components/word/word-frequency'
import { hasChosenAutoPlay, setAutoPlay } from '@/lib/auto-play'
import type { Word } from '@/lib/book'
import type { ClipPlayer } from '@/lib/use-clip-player'

type Props = { word: Word; player: ClipPlayer; ref?: Ref<HTMLHeadingElement>; offersAutoPlay?: boolean }

export function WordHeading({ word, player, ref, offersAutoPlay = false }: Props) {
  const [isOffering, setIsOffering] = useState(false)

  function offerOnce() {
    if (!offersAutoPlay || hasChosenAutoPlay()) return
    setAutoPlay(false)
    setIsOffering(true)
  }

  return (
    <div>
      <h1 ref={ref} tabIndex={-1} lang="en" className="text-[clamp(1.75rem,11vw,4rem)] sideways:text-3xl leading-none font-bold hyphens-auto wrap-anywhere outline-none">
        {word.headword}
      </h1>
      <div className="mt-3 flex flex-wrap items-center gap-1">
        <p className="text-lg">{word.pronunciations.map((ipa) => `[${ipa}]`).join(' ')}</p>
        <PlayButton player={player} track={word.track} clip={word.audio} label="播放發音" onPlay={offerOnce} />
        <WordFrequency word={word} />
      </div>
      {isOffering && (
        <>
          <p>跟著唸出聲，之後比較容易想起來。</p>
          <AutoPlayToggle />
        </>
      )}
    </div>
  )
}
