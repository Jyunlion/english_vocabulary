import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { Card, type Choice } from '@/features/study/card'
import { LeaveLink } from '@/features/study/leave-link'
import type { StudiedWord } from '@/features/book/api'
import { keepPractice, resumePractice, type Practice } from './kept-practice'
import { preloadAudio } from '@/lib/audio-cache'
import { isAutoPlayOn } from '@/lib/auto-play'
import { useLearned, type Learned } from './api'

const preloadedWords = 4

const choices: Choice[] = [
  { value: 'forgot', label: '還不熟', shortcut: '1', hint: '等一下再來' },
  { value: 'recalled', label: '記得', shortcut: '2', hint: '這次不再出現' },
]

function chosenWords({ days, oftenForgotten }: Learned, chosen: string): StudiedWord[] {
  if (chosen === 'forgotten') return oftenForgotten
  return days.find(({ date }) => date === chosen)?.words ?? []
}

export function PracticePage() {
  const { words: chosen = '' } = useParams()
  const learned = useLearned()
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      {learned.isSuccess ? (
        <Round chosen={chosen} words={chosenWords(learned.data, chosen)} />
      ) : (
        <div className="px-5 py-6">
          <LeaveLink to="/learned" />
          <div className="mt-6">
            <QueryState query={learned}>{() => null}</QueryState>
          </div>
        </div>
      )}
    </main>
  )
}

function Round({ chosen, words }: { chosen: string; words: StudiedWord[] }) {
  const queryClient = useQueryClient()
  const [practice, setPractice] = useState(() => resumePractice(chosen, words))
  const [turn, setTurn] = useState(0)
  const { clue, total, pending } = practice
  const [current, ...rest] = pending

  useEffect(() => {
    const upcoming = pending.slice(0, preloadedWords).filter(({ audio }) => audio)
    void preloadAudio(
      upcoming.map(({ track }) => track),
      clue === 'sound' || (clue !== null && isAutoPlayOn()),
    )
  }, [pending, clue])

  function update(next: Practice) {
    setPractice(next)
    keepPractice(chosen, next)
  }

  function show(next: StudiedWord[]) {
    update({ ...practice, pending: next })
    setTurn((previous) => previous + 1)
    if (next.length === 0) void queryClient.invalidateQueries({ queryKey: ['learned'] })
  }

  return (
    <>
      <header className="flex items-center gap-4 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 sm:px-5">
        <LeaveLink to="/learned" />
        <progress
          className="book-progress"
          aria-label="練習進度"
          max={Math.max(total, 1)}
          value={total - pending.length}
        />
        {current && <p className="shrink-0 pr-2 tabular-nums">還剩 {pending.length} 個</p>}
      </header>
      {current && !clue && (
        <section className="mx-5 mt-6 bg-field px-5 py-10 sm:mx-8 sm:px-8">
          <h1 className="text-3xl font-bold">要怎麼練習？</h1>
          <div className="mt-7 grid gap-3">
            <Button className="h-14 text-lg" onClick={() => update({ ...practice, clue: 'word' })}>
              看英文，想意思
            </Button>
            <Button variant="outline" className="h-14 text-lg" onClick={() => update({ ...practice, clue: 'sentence' })}>
              看例句，想單字
            </Button>
            {pending.some(({ audio }) => audio) && (
              <Button variant="outline" className="h-14 text-lg" onClick={() => update({ ...practice, clue: 'sound' })}>
                聽發音，想單字
              </Button>
            )}
          </div>
        </section>
      )}
      {current && clue && (
        <Card
          key={turn}
          item={{ mode: 'review', word: current }}
          choices={choices}
          startRevealed={false}
          clue={clue}
          onLearned={() => show(rest)}
          onRated={(rating) => show(rating === 'forgot' ? [...rest, current] : rest)}
        />
      )}
      {!current && (
        <section className="mx-5 mt-6 bg-field px-5 py-10 sm:mx-8 sm:px-8">
          <h1 className="text-3xl font-bold">{total > 0 ? '練習完了' : '沒有可以練習的單字'}</h1>
          <p className="mt-3 text-lg">練習不影響原本的複習安排，該複習時還是會出現。</p>
          <Button asChild className="mt-7 h-14 px-8 text-lg">
            <Link to="/">回到今天</Link>
          </Button>
        </section>
      )}
    </>
  )
}
