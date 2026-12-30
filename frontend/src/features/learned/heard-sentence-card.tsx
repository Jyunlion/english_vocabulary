import { useEffect, useState } from 'react'
import { Volume2 } from 'lucide-react'
import { RevealButton } from '@/components/reveal-button'
import { Button } from '@/components/ui/button'
import { BlankedSentence } from '@/components/word/sentence-prompt'
import { Highlighted } from '@/components/word/highlighted'
import type { StudiedWord } from '@/features/book/api'
import { useClipPlayer } from '@/lib/use-clip-player'
import { cn } from '@/lib/utils'
import { BlankCard, type BlankCardProps } from './blank-card'
import { SpentWhenAnswered } from './question-stage'
import { similarSoundingOptions, type HeardSentence } from './heard-sentence'
import { KeyPiece } from './verdict'

type Props = BlankCardProps & { word: StudiedWord; sentence: HeardSentence; pool: StudiedWord[] }

export function HeardSentenceCard({ word, sentence, pool, ...card }: Props) {
  const [options] = useState(() => similarSoundingOptions(word, pool))
  const [showsSentence, setShowsSentence] = useState(false)
  const isAnswered = card.chosen !== null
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
      gist={sentence.text}
      prompt={
        <div className="grid justify-items-center gap-3 sideways:gap-1">
          <Button variant="outline" aria-label="再聽一次" className={cn('rounded-full', showsSentence ? 'size-16 sideways:size-12' : 'size-[min(9rem,18dvh)]')} onClick={() => void play(track, audio)}>
            <Volume2 className="size-1/2" />
          </Button>
          {problem}
          {showsSentence ? (
            <BlankedSentence example={sentence} candidates={options.map(({ term }) => term)} isFilled={isAnswered} />
          ) : (
            <SpentWhenAnswered isAnswered={isAnswered}>
              <RevealButton className="ml-0" onClick={() => setShowsSentence(true)}>
                聽不清楚，看句子
              </RevealButton>
            </SpentWhenAnswered>
          )}
        </div>
      }
    >
      {!showsSentence && (
        <KeyPiece>
          <p lang="en" className="text-lg leading-normal">
            <Highlighted example={sentence} />
          </p>
        </KeyPiece>
      )}
    </BlankCard>
  )
}
