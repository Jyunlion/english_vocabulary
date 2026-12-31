import { useEffect, useRef, useState } from 'react'
import { BackLink } from '@/components/back-link'
import { EmptyState } from '@/components/empty-state'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { allMeanings } from '@/lib/book'
import { useOutbox, waitingText } from '@/lib/outbox'
import { keepPlace, keepUnlearnedWords, keptPlaceIn, useMarkKnown, useUnlearnedWords, wordsAtATime, type UnlearnedWord } from './known-words'

export function KnownWordsPage() {
  const words = useUnlearnedWords()
  return (
    <>
      <BackLink to="/book" label="全書" />
      <h1 className="text-3xl font-bold">挑出早就會的</h1>
      <QueryState query={words}>{(data) => (data.length === 0 ? <div className="mt-6"><EmptyState to="/" action="回到今天">書裡的單字都排進來了</EmptyState></div> : <Picker words={data} />)}</QueryState>
    </>
  )
}

function Picker({ words }: { words: UnlearnedWord[] }) {
  const [start, setStart] = useState(() => keptPlaceIn(words))
  const [marked, setMarked] = useState<Record<number, string>>({})
  const { mark, unmark } = useMarkKnown()
  const outbox = useOutbox()
  const list = useRef<HTMLParagraphElement>(null)
  const isMoved = useRef(false)
  const shown = words.slice(start, start + wordsAtATime)
  const next = start + wordsAtATime
  const count = Object.keys(marked).length

  useEffect(() => {
    if (!isMoved.current) return
    list.current?.focus({ preventScroll: true })
    list.current?.scrollIntoView({ block: 'start' })
  }, [start])

  function move(to: number) {
    isMoved.current = true
    keepPlace(to === 0 ? undefined : words[to])
    setStart(to)
  }

  function toggle(word: UnlearnedWord) {
    const { id } = word
    const { [id]: reviewId, ...others } = marked
    if (reviewId) unmark(id, reviewId)
    const next = reviewId ? others : { ...marked, [id]: mark(word) }
    setMarked(next)
    keepUnlearnedWords(words.filter((word) => next[word.id] === undefined))
  }

  return (
    <>
      <p ref={list} tabIndex={-1} className="mt-4 flex scroll-mt-4 items-baseline justify-between gap-4 outline-none">
        <span>常見的排在前面</span>
        <span className="text-muted-foreground tabular-nums">
          <span className="sr-only">第 </span>
          {start + 1}–{start + shown.length} / {words.length}
        </span>
      </p>
      <progress aria-hidden className="book-progress mt-2" max={words.length} value={start + shown.length} />
      <ul className="mt-3 border-t sm:grid sm:grid-cols-2 sm:gap-x-8">
        {shown.map((word) => (
          <li key={word.id} className="border-b">
            <label className="flex min-h-12 cursor-pointer items-center gap-4 py-1.5 hover:bg-muted">
              <input type="checkbox" className="size-6 shrink-0 accent-foreground" checked={marked[word.id] !== undefined} onChange={() => toggle(word)} />
              <span className="min-w-0 flex-1">
                <span lang="en" className="block text-xl leading-snug font-bold break-words">
                  {word.headword}
                </span>
                {marked[word.id] && <span className="block">{allMeanings(word.senses)}</span>}
              </span>
            </label>
          </li>
        ))}
      </ul>
      {outbox.stuck && (
        <p role="status" className="mt-4">
          {waitingText(outbox)}
        </p>
      )}
      <div className="sticky bottom-(--bottom-nav,0px) flex flex-wrap items-center gap-3 bg-background pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {next < words.length && (
          <Button className="h-12 px-6 text-base" onClick={() => move(next)}>
            看下 {Math.min(wordsAtATime, words.length - next)} 個
          </Button>
        )}
        {start > 0 && (
          <Button variant="outline" className="h-12 text-base" onClick={() => move(Math.max(0, start - wordsAtATime))}>
            上一頁
          </Button>
        )}
        <p role="status">{count > 0 && `${count} 個存好了，不用再學`}</p>
      </div>
    </>
  )
}
