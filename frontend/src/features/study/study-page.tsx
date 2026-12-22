import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Undo2, X } from 'lucide-react'
import { Link } from 'react-router'
import { ExtraWordsButton } from '@/components/extra-words-button'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { WordDetail } from '@/components/word/word-detail'
import { WordHeading } from '@/components/word/word-heading'
import { WordParts } from '@/components/word/word-parts'
import { api } from '@/lib/api'
import { isAutoPlayOn } from '@/lib/auto-play'
import { saveLater, savedFirst, useOutbox } from '@/lib/outbox'
import { canLearnMore, inRound, useSummary } from '@/lib/summary'
import { useClipPlayer } from '@/lib/use-clip-player'
import { createUUID } from '@/lib/uuid'
import { afterLearning, afterRating, progress, returnsIn, startSession, stepsLeft, withNextReview, type NextReview, type Queue, type QueueItem, type Rating, type Session } from './session'

const doubleTapMs = 400

const ratings: { value: Rating; label: string; shortcut: string }[] = [
  { value: 'forgot', label: '忘了', shortcut: '1' },
  { value: 'recalled', label: '想起來了', shortcut: '2' },
  { value: 'easy', label: '很熟', shortcut: '3' },
]

export function StudyPage() {
  const [round, setRound] = useState(1)
  const queue = useQuery({
    queryKey: ['queue', round],
    queryFn: () => savedFirst(() => api<Queue>('/queue')),
    staleTime: Infinity,
    gcTime: 0,
  })
  if (!queue.isSuccess) {
    return (
      <main className="mx-auto max-w-2xl px-5 py-6">
        <LeaveLink />
        <div className="mt-6">
          <QueryState query={queue}>{() => null}</QueryState>
        </div>
      </main>
    )
  }
  return <Round key={round} queue={queue.data} onNextRound={() => setRound(round + 1)} />
}

type SavedRating = { before: Session; reviewPath: string }

function Round({ queue, onNextRound }: { queue: Queue; onNextRound: () => void }) {
  const [session, setSession] = useState(() => startSession(queue))
  const [turn, setTurn] = useState(0)
  const [lastRating, setLastRating] = useState<SavedRating | null>(null)
  const [restored, setRestored] = useState(false)
  const outbox = useOutbox()
  const current = session.pending[0]

  function advance(next: Session, saved: SavedRating | null, isRestored = false) {
    setSession(next)
    setLastRating(saved)
    setRestored(isRestored)
    setTurn((previous) => previous + 1)
  }

  function learned(item: QueueItem) {
    saveLater(`/words/${item.word.id}/card`, 'PUT')
    advance(afterLearning(session), null)
  }

  function rated(item: QueueItem, rating: Rating) {
    const reviewPath = `/words/${item.word.id}/reviews/${createUUID()}`
    saveLater<{ next: NextReview }>(reviewPath, 'PUT', { rating }, ({ next }) => {
      setSession((latest) => withNextReview(latest, reviewPath, next))
      setLastRating((latest) => latest && { ...latest, before: withNextReview(latest.before, reviewPath, next) })
    })
    advance(afterRating(session, rating, reviewPath), { before: session, reviewPath })
  }

  function undo({ before, reviewPath }: SavedRating) {
    saveLater(reviewPath, 'DELETE')
    advance(before, null, true)
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      <header className="flex items-center gap-4 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 sm:px-5">
        <LeaveLink />
        <progress className="book-progress" aria-label="這一輪的進度" max={1} value={progress(session)} />
        {current && <p className="shrink-0 pr-2 tabular-nums">還剩 {stepsLeft(session)} 步</p>}
        {lastRating && (
          <Button
            variant="ghost"
            className="h-11 shrink-0 px-3"
            aria-label="復原上一次評分"
            onClick={() => undo(lastRating)}
          >
            <Undo2 className="size-5" />
            復原
          </Button>
        )}
      </header>
      {outbox.stuck && (
        <p role="status" className="px-5 pb-3 sm:px-8">
          現在連不上，{outbox.waiting} 筆紀錄先存在這台裝置，連上後會自動儲存。你可以繼續學。
        </p>
      )}
      {current ? (
        <Card
          key={turn}
          item={current}
          startRevealed={restored}
          onLearned={() => learned(current)}
          onRated={(rating) => rated(current, rating)}
        />
      ) : (
        <Finished learned={session.learned} recalled={session.recalled} onNextRound={onNextRound} />
      )}
    </main>
  )
}

type CardProps = {
  item: QueueItem
  startRevealed: boolean
  onLearned: () => void
  onRated: (rating: Rating) => void
}

function Card({ item, startRevealed, onLearned, onRated }: CardProps) {
  const { word, section, mode, next } = item
  const [revealed, setRevealed] = useState(startRevealed || mode === 'learn')
  const heading = useRef<HTMLHeadingElement>(null)
  const offeredRatings = next && next.easy === next.recalled ? ratings.filter(({ value }) => value !== 'easy') : ratings
  const player = useClipPlayer()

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
      if (event.key.toLowerCase() === 'p' && word.audio) void player.play(word.track, word.audio)
      const rating = offeredRatings.find(({ shortcut }) => shortcut === event.key)
      if (rating && revealed && mode === 'review') onRated(rating.value)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  return (
    <>
      <div className="flex-1">
        <section className="space-y-7 bg-field px-5 py-8 sm:px-8">
          <WordHeading ref={heading} word={word} player={player} />
          {revealed ? <WordParts parts={word.parts} /> : <div className="h-15 sm:h-16" />}
        </section>
        {revealed && (
          <div className="space-y-7 px-5 py-7 sm:px-8">
            <WordDetail word={word} player={player} />
            <p className="text-muted-foreground">
              <span lang="en">{section.affix}</span>，書本第 {word.page} 頁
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
            {offeredRatings.map(({ value, label, shortcut }) => (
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
                <span className="text-sm font-normal opacity-80">{returnsIn(value, next)}</span>
              </Button>
            ))}
          </div>
        )}
      </footer>
    </>
  )
}

type FinishedProps = { learned: number; recalled: number; onNextRound: () => void }

function Finished({ learned, recalled, onNextRound }: FinishedProps) {
  const queryClient = useQueryClient()
  const summary = useSummary()
  const { waiting } = useOutbox()
  useEffect(() => {
    if (waiting > 0) return
    void queryClient.invalidateQueries({ queryKey: ['summary'] })
    void queryClient.invalidateQueries({ queryKey: ['sections'] })
  }, [queryClient, waiting])

  const remaining = summary.data && !summary.isFetching ? inRound(summary.data) : 0
  const results = [learned > 0 && `學了 ${learned} 個新單字`, recalled > 0 && `想起 ${recalled} 個單字`].filter(Boolean)
  return (
    <section className="mx-5 mt-6 bg-field px-5 py-10 sm:mx-8 sm:px-8">
      <h1 className="text-3xl font-bold">{remaining > 0 ? '這一輪做完了' : '今天的份做完了'}</h1>
      {results.length > 0 && <p className="mt-3 text-lg">今天{results.join('，')}。</p>}
      <div className="mt-7 flex flex-wrap gap-3">
        {remaining > 0 && (
          <Button className="h-14 px-8 text-lg" onClick={onNextRound}>
            再做一輪
          </Button>
        )}
        <Button asChild variant={remaining > 0 ? 'outline' : 'default'} className="h-14 px-8 text-lg">
          <Link to="/">回到今天</Link>
        </Button>
        {summary.data && !summary.isFetching && canLearnMore(summary.data) && (
          <ExtraWordsButton summary={summary.data} onAdded={onNextRound} />
        )}
      </div>
    </section>
  )
}

function LeaveLink() {
  return (
    <Button asChild variant="ghost" size="icon" className="size-11 rounded-full">
      <Link to="/" aria-label="離開，進度已保留">
        <X className="size-5" />
      </Link>
    </Button>
  )
}
