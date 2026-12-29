import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { Pause, Play, SkipBack, SkipForward } from 'lucide-react'
import { Link, useLocation, useNavigationType, useParams } from 'react-router'
import { LoadingIcon } from '@/components/loading-icon'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { widestRunEms } from '@/components/word/headword-width'
import { fromToday, learnedWords, useSection, type StudiedWord } from '@/features/book/api'
import { pageLink, pagePath, usePage } from '@/features/book/place'
import { LeaveLink } from '@/features/study/leave-link'
import { RoundHeader } from '@/features/study/round-header'
import { isStored, preloadAudio } from '@/lib/audio-cache'
import { allMeanings, type Word } from '@/lib/book'
import { keep, kept, keptBefore } from '@/lib/kept-today'
import { useClipPlayer } from '@/lib/use-clip-player'
import { cn } from '@/lib/utils'
import { chosenWords, useLearned } from './api'
import { clipsOf } from './clips'
import { listeningPath, markDone, sectionPath } from './kept-practice'

const preloadedWords = 3
const storageKey = 'listening'
const nothingStored = '現在連不上網站，這個和後面的單字都還沒存在這台裝置。連上後再按播放。'
const wayBack: Record<string, string> = { '/': '回到今天', '/learned': '回到練習' }

type Place = { chosen: string; wordId: number | null }

function positionIn(place: Place | null, chosen: string, words: Word[]) {
  return place?.chosen === chosen ? Math.max(0, words.findIndex(({ id }) => id === place.wordId)) : 0
}

async function nextStored(words: Word[], first: number) {
  for (let index = first; index < words.length; index += 1) if (await isStored(words[index].track)) return index
  return -1
}

function describeSkipped(count: number) {
  return `現在連不上網站，跳過了 ${count} 個還沒存在這台裝置的單字。`
}

export function ListenPage() {
  const { words: chosen = '' } = useParams()
  const { state } = useLocation() as { state: (Partial<typeof fromToday> & { plays?: boolean }) | null }
  const isOpened = useNavigationType() === 'PUSH'
  const learned = useLearned()
  const leaveTo = state?.from === fromToday.from ? '/' : '/learned'
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      {learned.isSuccess ? (
        <Playlist chosen={chosen} words={chosenWords(learned.data, chosen)} leaveTo={leaveTo} plays={isOpened && state?.plays === true} />
      ) : (
        <div className="px-5 py-6">
          <LeaveLink to={leaveTo} />
          <div className="mt-6">
            <QueryState query={learned}>{() => null}</QueryState>
          </div>
        </div>
      )}
    </main>
  )
}

export function SectionListenPage() {
  const { sectionId = '' } = useParams()
  return <LearnedPlaylist query={useSection(sectionId)} chosen={sectionPath(sectionId)} leaveTo={sectionPath(sectionId)} />
}

export function BookPageListenPage() {
  const { page = '' } = useParams()
  return <LearnedPlaylist query={usePage(page)} chosen={pagePath(page)} leaveTo={pageLink(page)} />
}

function LearnedPlaylist({ query, chosen, leaveTo }: { query: UseQueryResult<{ words: StudiedWord[] }, Error>; chosen: string; leaveTo: string }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      {query.isSuccess ? (
        <Playlist chosen={chosen} words={learnedWords(query.data)} leaveTo={leaveTo} />
      ) : (
        <div className="px-5 py-6">
          <LeaveLink to={leaveTo} />
          <div className="mt-6">
            <QueryState query={query}>{() => null}</QueryState>
          </div>
        </div>
      )}
    </main>
  )
}

function Playlist({ chosen, words, leaveTo, plays = false }: { chosen: string; words: Word[]; leaveTo: string; plays?: boolean }) {
  const audible = useMemo(() => words.filter(({ audio }) => audio), [words])
  const [position, setPosition] = useState(() => positionIn(kept<Place>(storageKey), chosen, audible))
  const [earlier, setEarlier] = useState(() => positionIn(keptBefore<Place>(storageKey), chosen, audible))
  const [skipped, setSkipped] = useState(0)
  const [isStuck, setIsStuck] = useState(false)
  const turn = useRef(0)
  const { playAll, stop, playing, loading, failure } = useClipPlayer()
  const notice = isStuck ? nothingStored : skipped > 0 ? describeSkipped(skipped) : null
  const current = audible.at(position)


  const moveTo = useCallback(
    (index: number) => {
      turn.current += 1
      setPosition(index)
      setEarlier(0)
      setIsStuck(false)
      keep(storageKey, { chosen, wordId: audible.at(index)?.id ?? null } satisfies Place)
    },
    [audible, chosen],
  )

  useEffect(() => {
    void preloadAudio(
      audible.slice(position, position + preloadedWords).map(({ track }) => track),
      playing !== null,
    )
  }, [audible, position, playing])

  const playFrom = useCallback(
    function playOn(index: number) {
      const word = audible.at(index)
      moveTo(index)
      if (word) void playAll(word.track, clipsOf(word), () => playOn(index + 1), () => void skipMissing(index))
      else markDone(listeningPath(chosen))

      async function skipMissing(missing: number) {
        const startedIn = turn.current
        const next = await nextStored(audible, missing + 1)
        if (turn.current !== startedIn) return
        if (next < 0) return setIsStuck(true)
        setSkipped((count) => count + next - missing)
        playOn(next)
      }
    },
    [audible, chosen, moveTo, playAll],
  )

  useEffect(() => () => void (turn.current += 1), [])

  const playAnew = useCallback(
    (index: number) => {
      setSkipped(0)
      playFrom(index)
    },
    [playFrom],
  )

  const hasPlayed = useRef(!plays || earlier > 0)
  useEffect(() => {
    if (hasPlayed.current) return
    hasPlayed.current = true
    playAnew(position)
  }, [playAnew, position])

  const move = useCallback(
    (index: number) => {
      if (index < 0 || index >= audible.length) return
      if (playing) playAnew(index)
      else moveTo(index)
    },
    [audible, playing, playAnew, moveTo],
  )

  useLockScreenControls(current?.headword, { play: () => playAnew(position), pause: stop, previoustrack: () => move(position - 1), nexttrack: () => move(position + 1) })

  return (
    <>
      <RoundHeader
        leaveTo={leaveTo}
        label="播放進度"
        done={position}
        total={audible.length}
        remaining={current ? `第 ${position + 1} 個，共 ${audible.length} 個` : null}
        onUndo={null}
      />
      {current ? (
        <>
          <Shown key={current.id} word={current} />
          <footer className="sticky bottom-0 bg-field px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-8 sideways:pt-1 sideways:pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            {(failure ?? notice) && (
              <p role={failure ? 'alert' : 'status'} className={cn('mb-3', failure && 'text-destructive')}>
                {failure ?? notice}
              </p>
            )}
            {earlier > 0 && !playing && (
              <Button variant="ghost" className="mx-auto mb-2 flex h-auto min-h-11 max-w-full py-2 text-base whitespace-normal hover:bg-foreground/5" onClick={() => playAnew(earlier)}>
                接著上次聽到的第 {earlier + 1} 個播放
              </Button>
            )}
            <div className="flex items-center justify-center gap-8">
              <Button variant="ghost" className="size-14 rounded-full hover:bg-foreground/5" aria-label="上一個" disabled={position === 0} onClick={() => move(position - 1)}>
                <SkipBack className="size-7" fill="currentColor" />
              </Button>
              <Button className="size-20 rounded-full sideways:size-14" aria-label={playing ? '暫停' : '播放'} onClick={() => (playing ? stop() : playAnew(position))}>
                {loading ? <LoadingIcon icon={Pause} className="size-9" /> : playing ? <Pause className="size-9" fill="currentColor" /> : <Play className="size-9 translate-x-0.5" fill="currentColor" />}
              </Button>
              <Button variant="ghost" className="size-14 rounded-full hover:bg-foreground/5" aria-label="下一個" disabled={position === audible.length - 1} onClick={() => move(position + 1)}>
                <SkipForward className="size-7" fill="currentColor" />
              </Button>
            </div>
          </footer>
        </>
      ) : (
        <section className="mx-5 mt-6 bg-field px-5 py-10 sm:mx-8 sm:px-8">
          <h1 className="text-3xl font-bold">{audible.length > 0 ? '播完了' : '沒有可以播放的單字'}</h1>
          <div className="mt-7 flex flex-wrap gap-3">
            {audible.length > 0 && (
              <Button className="h-14 px-8 text-lg" onClick={() => playAnew(0)}>
                再聽一次
              </Button>
            )}
            <Button asChild variant="outline" className="h-14 px-8 text-lg">
              <Link to={leaveTo}>{wayBack[leaveTo] ?? '回到這一組'}</Link>
            </Button>
          </div>
        </section>
      )}
    </>
  )
}

function Shown({ word: { headword, pronunciations, senses, examples } }: { word: Word }) {
  return (
    <div className="flex flex-1 flex-col bg-field sideways:flex-row sideways:items-center">
      <section className="flex flex-1 flex-col justify-center px-5 py-8 sm:px-8 sideways:py-3">
        <h1
          lang="en"
          className="font-bold leading-[1.1] hyphens-auto wrap-anywhere [--largest:6rem] sideways:[--largest:3rem]"
          style={{ fontSize: `clamp(2rem, calc((min(100vw, 42rem) - 3.5rem) / ${widestRunEms(headword).toFixed(2)}), var(--largest))` }}
        >
          {headword}
        </h1>
        <p className="mt-3 text-lg">{pronunciations.map((ipa) => `[${ipa}]`).join(' ')}</p>
        <p className="mt-4 text-2xl leading-snug font-bold">{allMeanings(senses)}</p>
      </section>
      <ul className="min-h-40 space-y-4 px-5 pb-4 sm:px-8 sideways:min-h-0 sideways:flex-1 sideways:py-3">
        {examples.map(({ text, translation }) => (
          <li key={text}>
            <p lang="en" className="text-lg leading-relaxed whitespace-pre-line">
              {text}
            </p>
            <p className="leading-relaxed whitespace-pre-line text-muted-foreground">{translation}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

type Controls = Partial<Record<MediaSessionAction, () => void>>

function useLockScreenControls(title: string | undefined, controls: Controls) {
  useEffect(() => {
    if (!('mediaSession' in navigator) || !title) return
    const session = navigator.mediaSession
    session.metadata = new MediaMetadata({ title })
    const actions = Object.entries(controls) as [MediaSessionAction, () => void][]
    for (const [action, handle] of actions) session.setActionHandler(action, handle)
    return () => {
      session.metadata = null
      for (const [action] of actions) session.setActionHandler(action, null)
    }
  })
}
