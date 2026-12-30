import { WordDetail } from '@/components/word/word-detail'
import type { ClipPlayer } from '@/lib/use-clip-player'
import type { StudiedWord } from './api'
import { trackName } from './place'
import { WordStanding } from './word-standing'

export function WordRest({ word, player }: { word: StudiedWord; player: ClipPlayer }) {
  return (
    <>
      <WordDetail word={word} player={player} isDense>
        <p className="flex min-h-11 items-center text-muted-foreground">
          書本第 {word.page} 頁{word.track > 0 && `，${trackName(word.track)}`}
        </p>
      </WordDetail>
      <WordStanding word={word} />
    </>
  )
}
