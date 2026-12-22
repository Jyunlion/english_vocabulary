import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { Card, type Choice } from '@/features/study/card'
import { LeaveLink } from '@/features/study/leave-link'
import { useLearned, type ForgottenWord } from './api'

const choices: Choice[] = [
  { value: 'forgot', label: '還不熟', shortcut: '1', hint: '等一下再來' },
  { value: 'recalled', label: '記得', shortcut: '2', hint: '這次不再出現' },
]

export function PracticePage() {
  const learned = useLearned()
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      {learned.isSuccess ? (
        <Practice words={learned.data.oftenForgotten} />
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

function Practice({ words }: { words: ForgottenWord[] }) {
  const queryClient = useQueryClient()
  const [practiced] = useState(words)
  const [pending, setPending] = useState(words)
  const [turn, setTurn] = useState(0)
  const [current, ...rest] = pending

  function show(next: ForgottenWord[]) {
    setPending(next)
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
          max={Math.max(practiced.length, 1)}
          value={practiced.length - pending.length}
        />
        {current && <p className="shrink-0 pr-2 tabular-nums">還剩 {pending.length} 個</p>}
      </header>
      {current ? (
        <Card
          key={turn}
          item={{ mode: 'review', word: current }}
          choices={choices}
          startRevealed={false}
          onLearned={() => show(rest)}
          onRated={(rating) => show(rating === 'forgot' ? [...rest, current] : rest)}
        />
      ) : (
        <section className="mx-5 mt-6 bg-field px-5 py-10 sm:mx-8 sm:px-8">
          <h1 className="text-3xl font-bold">{practiced.length > 0 ? '練習完了' : '沒有常忘記的單字'}</h1>
          <p className="mt-3 text-lg">練習不影響原本的複習安排，該複習時還是會出現。</p>
          <Button asChild className="mt-7 h-14 px-8 text-lg">
            <Link to="/">回到今天</Link>
          </Button>
        </section>
      )}
    </>
  )
}
