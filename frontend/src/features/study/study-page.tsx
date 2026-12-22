import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Undo2 } from 'lucide-react'
import { Link } from 'react-router'
import { ExtraWordsButton } from '@/components/extra-words-button'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { preloadAudio } from '@/lib/audio-cache'
import { isAutoPlayOn } from '@/lib/auto-play'
import { saveLater, useOutbox } from '@/lib/outbox'
import { canLearnMore, inRound, useSummary } from '@/lib/summary'
import { createUUID } from '@/lib/uuid'
import { Card, type Choice } from './card'
import { keepSession, loadSession } from './kept-session'
import { LeaveLink } from './leave-link'
import { afterLearning, afterRating, progress, returnsIn, stepsLeft, withNextReview, type NextReview, type QueueItem, type Rating, type Session } from './session'

const preloadedCards = 4

const ratings: Choice[] = [
  { value: 'forgot', label: '忘了', shortcut: '1' },
  { value: 'recalled', label: '想起來了', shortcut: '2' },
  { value: 'easy', label: '很熟', shortcut: '3' },
]

function ratingsFor({ next }: QueueItem): Choice[] {
  const sameDay = next !== null && next.easy === next.recalled
  return ratings
    .filter(({ value }) => !(sameDay && value === 'easy'))
    .map((rating) => ({ ...rating, hint: returnsIn(rating.value, next) }))
}

export function StudyPage() {
  const [round, setRound] = useState(1)
  const queue = useQuery({
    queryKey: ['queue', round],
    queryFn: loadSession,
    networkMode: 'always',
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
  return <Round key={round} opening={queue.data} onNextRound={() => setRound(round + 1)} />
}

type SavedRating = { before: Session; reviewPath: string }

function Round({ opening, onNextRound }: { opening: Session; onNextRound: () => void }) {
  const [session, setSession] = useState(opening)
  const [turn, setTurn] = useState(0)
  const [lastRating, setLastRating] = useState<SavedRating | null>(null)
  const [restored, setRestored] = useState(false)
  const outbox = useOutbox()
  const current = session.pending[0]

  useEffect(() => keepSession(session), [session])

  useEffect(() => {
    const upcoming = session.pending.slice(0, preloadedCards).filter(({ word }) => word.audio)
    void preloadAudio(
      upcoming.map(({ word }) => word.track),
      isAutoPlayOn(),
    )
  }, [session.pending])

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
          choices={ratingsFor(current)}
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
