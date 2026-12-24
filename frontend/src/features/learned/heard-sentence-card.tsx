import { useEffect, useState } from 'react'
import { Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PlayButton } from '@/components/word/play-button'
import { BlankedSentence } from '@/components/word/sentence-prompt'
import type { StudiedWord } from '@/features/book/api'
import { useClipPlayer } from '@/lib/use-clip-player'
import { BlankCard, type BlankCardProps } from './blank-card'
import { similarSoundingOptions, type HeardSentence } from './heard-sentence'

type Props = BlankCardProps & { word: StudiedWord; sentence: HeardSentence; pool: StudiedWord[] }

export function HeardSentenceCard({ word, sentence, pool, ...card }: Props) {
  const [options] = useState(() => similarSoundingOptions(word, pool))
  const [showsSentence, setShowsSentence] = useState(false)
  const player = useClipPlayer()
  const { play, failure } = player
  const { track } = word
  const { audio } = sentence

  useEffect(() => {
    void play(track, audio, false)
  }, [play, track, audio])

  const problem = failure && (
    <p role="alert" className="mt-3">
      {failure}
    </p>
  )

  return (
    <BlankCard
      {...card}
      sentence={sentence}
      question="句子裡有哪一個單字？"
      options={options}
      answer={word.headword}
      prompt={
        <div className="grid justify-items-start gap-3">
          <Button variant="outline" className="h-14 px-6 text-lg" onClick={() => void play(track, audio)}>
            <Volume2 className="size-6" />
            再聽一次
          </Button>
          {problem}
          {showsSentence ? (
            <BlankedSentence example={sentence} />
          ) : (
            <Button variant="ghost" className="-ml-4 h-11 text-base text-muted-foreground" onClick={() => setShowsSentence(true)}>
              聽不清楚，看句子
            </Button>
          )}
        </div>
      }
    >
      <PlayButton player={player} track={track} clip={audio} label="再聽一次句子" className="-ml-3" />
      {problem}
    </BlankCard>
  )
}
