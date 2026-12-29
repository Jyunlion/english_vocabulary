import { useState, type CSSProperties, type Ref } from 'react'
import { AutoPlayToggle } from '@/components/auto-play-toggle'
import { widestRunEms } from '@/components/word/headword-width'
import { PlayButton } from '@/components/word/play-button'
import { WordFrequency } from '@/components/word/word-frequency'
import { hasChosenAutoPlay, setAutoPlay } from '@/lib/auto-play'
import type { Word } from '@/lib/book'
import type { ClipPlayer } from '@/lib/use-clip-player'
import { cn } from '@/lib/utils'

type Size = 'front' | 'fitted'

const sizes: Record<Size, string> = {
  front: '[--largest:min(6rem,12dvh)] sm:[--largest:min(6.5rem,12dvh)] sideways:[--largest:3rem]',
  fitted: '[--largest:min(13vw,4rem)] sideways:[--largest:1.875rem]',
}

type Props = { word: Word; player: ClipPlayer; ref?: Ref<HTMLHeadingElement>; offersAutoPlay?: boolean; size?: Size }

export function WordHeading({ word, player, ref, offersAutoPlay = false, size }: Props) {
  const [isOffering, setIsOffering] = useState(false)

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
        style={size && ({ '--ems': widestRunEms(word.headword) } as CSSProperties)}
        className={cn(size ? `text-[clamp(1.125rem,calc(100cqi/var(--ems)),var(--largest))] ${sizes[size]}` : 'text-[clamp(1.75rem,11vw,4rem)] sideways:text-3xl', 'leading-none font-bold wrap-anywhere outline-none', size && word.headword.includes(' ') ? 'hyphens-manual' : 'hyphens-auto')}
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
