import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { Card, type Choice } from '@/features/study/card'
import { LeaveLink } from '@/features/study/leave-link'
import { RoundHeader } from '@/features/study/round-header'
import type { StudiedWord } from '@/features/book/api'
import { keepPractice, resumePractice, type Practice, readingPath } from './kept-practice'
import { preloadAudio } from '@/lib/audio-cache'
import { isAutoPlayOn } from '@/lib/auto-play'
import { api } from '@/lib/api'
import { chosenWords, useLearned } from './api'

const preloadedWords = 4

const choices: Choice[] = [
  { value: 'forgot', label: '還不熟', shortcut: '1', hint: '等一下再來' },
  { value: 'recalled', label: '記得', shortcut: '2', hint: '這次不再出現' },
]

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

export function ReadingPracticePage() {
  const { readingId = '' } = useParams()
  const reading = readingPath(readingId)
  const words = useQuery({
    queryKey: ['readings', readingId, 'words'],
    queryFn: async () => (await api<{ words: StudiedWord[] }>(`${reading}/words`)).words,
    staleTime: Infinity,
  })
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      {words.isSuccess ? (
        <Round chosen={reading} words={words.data} leaveTo={reading} />
      ) : (
        <div className="px-5 py-6">
          <LeaveLink to={reading} />
          <div className="mt-6">
            <QueryState query={words}>{() => null}</QueryState>
          </div>
        </div>
      )}
    </main>
  )
}

function Round({ chosen, words, leaveTo = '/learned' }: { chosen: string; words: StudiedWord[]; leaveTo?: string }) {
  const queryClient = useQueryClient()
  const [practice, setPractice] = useState(() => resumePractice(chosen, words))
  const [turn, setTurn] = useState(0)
  const [before, setBefore] = useState<StudiedWord[] | null>(null)
  const [restored, setRestored] = useState(false)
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

  function show(next: StudiedWord[], undoTo: StudiedWord[] | null, isRestored = false) {
    update({ ...practice, pending: next })
    setBefore(undoTo)
    setRestored(isRestored)
    setTurn((previous) => previous + 1)
    if (next.length === 0) void queryClient.invalidateQueries({ queryKey: ['learned'] })
  }

  return (
    <>
      <RoundHeader
        leaveTo={leaveTo}
        label="練習進度"
        done={total - pending.length}
        total={total}
        remaining={current ? `還剩 ${pending.length} 個` : null}
        onUndo={before && (() => show(before, null, true))}
      />
      {current && !clue && (
        <section className="mx-5 mt-6 bg-field px-5 py-10 sm:mx-8 sm:px-8">
          <h1 className="text-3xl font-bold">要怎麼練習？</h1>
          <div className="mt-7 grid grid-cols-[minmax(0,1fr)] gap-3">
            <Button className="h-auto min-h-14 py-2 text-lg whitespace-normal" onClick={() => update({ ...practice, clue: 'word' })}>
              看英文，想意思
            </Button>
            <Button variant="outline" className="h-auto min-h-14 py-2 text-lg whitespace-normal" onClick={() => update({ ...practice, clue: 'parts' })}>
              看中文和構詞，想單字
            </Button>
            <Button variant="outline" className="h-auto min-h-14 py-2 text-lg whitespace-normal" onClick={() => update({ ...practice, clue: 'sentence' })}>
              看例句，想單字
            </Button>
            {pending.some(({ audio }) => audio) && (
              <Button variant="outline" className="h-auto min-h-14 py-2 text-lg whitespace-normal" onClick={() => update({ ...practice, clue: 'sound' })}>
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
          startRevealed={restored}
          clue={clue}
          onLearned={() => show(rest, null)}
          onRated={(rating) => show(rating === 'forgot' ? [...rest, current] : rest, pending)}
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
