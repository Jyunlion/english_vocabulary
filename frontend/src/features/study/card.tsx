import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { Button } from '@/components/ui/button'
import { SentencePrompt } from '@/components/word/sentence-prompt'
import { WordDetail } from '@/components/word/word-detail'
import { WordHeading } from '@/components/word/word-heading'
import { WordParts } from '@/components/word/word-parts'
import { isAutoPlayOn } from '@/lib/auto-play'
import type { Section } from '@/lib/book'
import { useClipPlayer } from '@/lib/use-clip-player'
import type { QueueItem, Rating } from './session'

const doubleTapMs = 400

export type Choice = { value: Rating; label: string; shortcut: string; hint?: string | null }

type CardProps = {
  item: Pick<QueueItem, 'mode' | 'word'> & { section?: Section }
  choices: Choice[]
  startRevealed: boolean
  sentenceFirst?: boolean
  onLearned: () => void
  onRated: (rating: Rating) => void
}

export function Card({ item, choices, startRevealed, sentenceFirst = false, onLearned, onRated }: CardProps) {
  const { word, section, mode } = item
  const [revealed, setRevealed] = useState(startRevealed || mode === 'learn')
  const heading = useRef<HTMLHeadingElement>(null)
  const player = useClipPlayer()
  const clue = sentenceFirst && !revealed ? word.examples.find(({ focus }) => focus && focus.length > 0) : undefined

  const shownAt = useRef(0)
  useEffect(() => {
    shownAt.current = performance.now()
  }, [revealed])

  const { play } = player
  useEffect(() => {
    if (revealed && word.audio && isAutoPlayOn()) void play(word.track, word.audio, false)
  }, [revealed, word, play])

  function unlessDoubleTap(action: () => void) {
    return (event: MouseEvent) => {
      const usedPointer = event.detail > 0
      if (usedPointer && performance.now() - shownAt.current < doubleTapMs) return
      action()
    }
  }

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key === ' ' && !(event.target instanceof HTMLElement && event.target.closest('button, a'))) {
        event.preventDefault()
        if (!revealed) setRevealed(true)
        else if (mode === 'learn') onLearned()
      }
      if (event.key.toLowerCase() === 'p' && word.audio && !clue) void player.play(word.track, word.audio)
      const rating = choices.find(({ shortcut }) => shortcut === event.key)
      if (rating && revealed && mode === 'review') onRated(rating.value)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  return (
    <>
      <div className="flex-1">
        <section className="space-y-7 bg-field px-5 py-8 sm:px-8">
          {clue ? (
            <SentencePrompt example={clue} />
          ) : (
            <>
              <WordHeading ref={heading} word={word} player={player} />
              {revealed ? <WordParts parts={word.parts} /> : <div className="h-15 sm:h-16" />}
            </>
          )}
        </section>
        {revealed && (
          <div className="space-y-7 px-5 py-7 sm:px-8">
            <WordDetail word={word} player={player} />
            <p className="text-muted-foreground">
              {section && (
                <>
                  <span lang="en">{section.affix}</span>，
                </>
              )}
              書本第 {word.page} 頁
            </p>
          </div>
        )}
      </div>
      <footer className="sticky bottom-0 bg-background before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-10 before:bg-linear-to-t before:from-background before:to-transparent px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-8">
        {player.failed && (
          <p role="alert" className="mb-3 text-destructive">
            這段發音播不出來，請再按一次。
          </p>
        )}
        {!revealed && (
          <Button className="h-14 w-full text-lg" onClick={unlessDoubleTap(() => setRevealed(true))}>
            看答案
          </Button>
        )}
        {revealed && mode === 'learn' && (
          <Button className="h-14 w-full text-lg" onClick={unlessDoubleTap(onLearned)}>
            下一個
          </Button>
        )}
        {revealed && mode === 'review' && (
          <div className="grid auto-cols-fr grid-flow-col gap-2">
            {choices.map(({ value, label, shortcut, hint }) => (
              <Button
                key={value}
                variant={value === 'recalled' ? 'default' : 'outline'}
                className="h-16 flex-col gap-0.5 px-1 text-lg leading-tight"
                aria-keyshortcuts={shortcut}
                onClick={unlessDoubleTap(() => onRated(value))}
              >
                <span>
                  {label}
                  <kbd aria-hidden className="ml-2 hidden font-sans text-sm opacity-70 [@media(hover:hover)]:inline">
                    {shortcut}
                  </kbd>
                </span>
                {hint && <span className="text-sm font-normal opacity-80">{hint}</span>}
              </Button>
            ))}
          </div>
        )}
      </footer>
    </>
  )
}
