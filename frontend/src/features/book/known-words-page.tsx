import { useEffect, useRef, useState } from 'react'
import { BackLink } from '@/components/back-link'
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
      <QueryState query={words}>{(data) => (data.length === 0 ? <p className="mt-3 text-lg">書裡的單字都排進來了，沒有要挑的。</p> : <Picker words={data} />)}</QueryState>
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

  function toggle({ id }: UnlearnedWord) {
    const { [id]: reviewId, ...others } = marked
    if (reviewId) unmark(id, reviewId)
    const next = reviewId ? others : { ...marked, [id]: mark(id) }
    setMarked(next)
    keepUnlearnedWords(words.filter((word) => next[word.id] === undefined))
  }

  return (
    <>
      <p className="mt-3">看到英文就知道意思的，勾起來。勾了會出現書上的意思，不一樣就取消。勾起來的不用再學，兩個星期後起會慢慢問你一次確認。常見的字排在前面，看到大多不會時就可以停。</p>
      <p ref={list} tabIndex={-1} className="mt-6 scroll-mt-4 outline-none">
        還沒學的第 {start + 1} 到 {start + shown.length} 個，共 {words.length} 個。書裡重複的只列一次。
      </p>
      <ul className="mt-3 border-t">
        {shown.map((word) => (
          <li key={word.id} className="border-b">
            <label className="flex min-h-14 cursor-pointer items-center gap-4 py-2 hover:bg-muted">
              <input type="checkbox" className="size-6 shrink-0 accent-foreground" checked={marked[word.id] !== undefined} onChange={() => toggle(word)} />
              <span className="min-w-0 flex-1">
                <span lang="en" className="block text-xl font-bold break-words">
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
      <div className="mt-6 flex flex-wrap items-center gap-3">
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
        <p role="status">{count > 0 && `挑出 ${count} 個`}</p>
      </div>
    </>
  )
}
