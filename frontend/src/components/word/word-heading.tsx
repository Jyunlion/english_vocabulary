import type { Ref } from 'react'
import { PlayButton } from '@/components/word/play-button'
import type { Word } from '@/lib/book'
import type { ClipPlayer } from '@/lib/use-clip-player'

type Props = { word: Word; player: ClipPlayer; ref?: Ref<HTMLHeadingElement> }

export function WordHeading({ word, player, ref }: Props) {
  return (
    <div>
      <h1 ref={ref} tabIndex={-1} lang="en" className="text-[clamp(1.75rem,11vw,4rem)] sideways:text-3xl leading-none font-bold hyphens-auto wrap-anywhere outline-none">
        {word.headword}
      </h1>
      <div className="mt-3 flex items-center gap-1">
        <p className="text-lg">{word.pronunciations.map((ipa) => `[${ipa}]`).join(' ')}</p>
        <PlayButton player={player} track={word.track} clip={word.audio} label="播放發音" />
      </div>
    </div>
  )
}
