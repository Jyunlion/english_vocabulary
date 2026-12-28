import { useCallback, useEffect, useMemo, useState } from 'react'
import { Pause, Play, SkipBack, SkipForward } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router'
import { LoadingIcon } from '@/components/loading-icon'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { fromToday, learnedWords, useSection } from '@/features/book/api'
import { LeaveLink } from '@/features/study/leave-link'
import { RoundHeader } from '@/features/study/round-header'
import { preloadAudio } from '@/lib/audio-cache'
import { allMeanings, type Word } from '@/lib/book'
import { keep, kept } from '@/lib/kept-today'
import { useClipPlayer } from '@/lib/use-clip-player'
import { chosenWords, useLearned } from './api'
import { clipsOf } from './clips'
import { listeningPath, markDone, sectionPath } from './kept-practice'

const preloadedWords = 3
const storageKey = 'listening'
const wayBack: Record<string, string> = { '/': '回到今天', '/learned': '回到學過的單字' }

type Place = { chosen: string; wordId: number | null }

function keptPosition(chosen: string, words: Word[]) {
  const place = kept<Place>(storageKey)
  return place?.chosen === chosen ? Math.max(0, words.findIndex(({ id }) => id === place.wordId)) : 0
}

export function ListenPage() {
  const { words: chosen = '' } = useParams()
  const { state } = useLocation() as { state: Partial<typeof fromToday> | null }
  const learned = useLearned()
  const leaveTo = state?.from === fromToday.from ? '/' : '/learned'
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      {learned.isSuccess ? (
        <Playlist chosen={chosen} words={chosenWords(learned.data, chosen)} leaveTo={leaveTo} />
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
  const path = sectionPath(sectionId)
  const section = useSection(sectionId)
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      {section.isSuccess ? (
        <Playlist chosen={path} words={learnedWords(section.data)} leaveTo={path} />
      ) : (
        <div className="px-5 py-6">
          <LeaveLink to={path} />
          <div className="mt-6">
            <QueryState query={section}>{() => null}</QueryState>
          </div>
        </div>
      )}
    </main>
  )
}

function Playlist({ chosen, words, leaveTo }: { chosen: string; words: Word[]; leaveTo: string }) {
  const audible = useMemo(() => words.filter(({ audio }) => audio), [words])
  const [position, setPosition] = useState(() => keptPosition(chosen, audible))
  const { playAll, stop, playing, loading, failure } = useClipPlayer()
  const current = audible.at(position)

  const currentId = current?.id ?? null

  useEffect(() => keep(storageKey, { chosen, wordId: currentId } satisfies Place), [chosen, currentId])

  useEffect(() => {
    void preloadAudio(
      audible.slice(position, position + preloadedWords).map(({ track }) => track),
      playing !== null,
    )
  }, [audible, position, playing])

  const playFrom = useCallback(
    function playOn(index: number) {
      const word = audible.at(index)
      setPosition(index)
      if (word) void playAll(word.track, clipsOf(word), () => playOn(index + 1))
      else markDone(listeningPath(chosen))
    },
    [audible, chosen, playAll],
  )

  const move = useCallback(
    (index: number) => {
      if (index < 0 || index >= audible.length) return
      if (playing) playFrom(index)
      else setPosition(index)
    },
    [audible, playing, playFrom],
  )

  useLockScreenControls(current?.headword, { play: () => playFrom(position), pause: stop, previoustrack: () => move(position - 1), nexttrack: () => move(position + 1) })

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
          <footer className="sticky bottom-0 bg-background px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-8">
            {failure && (
              <p role="alert" className="mb-3 text-destructive">
                {failure}
              </p>
            )}
            <div className="flex gap-2 sm:gap-3">
              <Button variant="outline" className="h-14 w-[56px]" aria-label="上一個" disabled={position === 0} onClick={() => move(position - 1)}>
                <SkipBack className="size-6" />
              </Button>
              <Button className="h-14 min-w-0 flex-1 px-2 text-lg" onClick={() => (playing ? stop() : playFrom(position))}>
                {loading ? <LoadingIcon icon={Pause} className="size-6" /> : playing ? <Pause className="size-6" /> : <Play className="size-6" />}
                {playing ? '暫停' : '播放'}
              </Button>
              <Button
                variant="outline"
                className="h-14 w-[56px]"
                aria-label="下一個"
                disabled={position === audible.length - 1}
                onClick={() => move(position + 1)}
              >
                <SkipForward className="size-6" />
              </Button>
            </div>
          </footer>
        </>
      ) : (
        <section className="mx-5 mt-6 bg-field px-5 py-10 sm:mx-8 sm:px-8">
          <h1 className="text-3xl font-bold">{audible.length > 0 ? '播完了' : '沒有可以播放的單字'}</h1>
          <div className="mt-7 flex flex-wrap gap-3">
            {audible.length > 0 && (
              <Button className="h-14 px-8 text-lg" onClick={() => playFrom(0)}>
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
    <div className="flex-1">
      <section className="bg-field px-5 py-8 sm:px-8">
        <h1 lang="en" className="text-[clamp(2.25rem,11vw,4rem)] leading-none font-bold hyphens-auto wrap-anywhere">
          {headword}
        </h1>
        <p className="mt-3 text-lg">{pronunciations.map((ipa) => `[${ipa}]`).join(' ')}</p>
        <p className="mt-4 text-xl font-bold">{allMeanings(senses)}</p>
      </section>
      <ul className="space-y-5 px-5 py-7 sm:px-8">
        {examples.map(({ text, translation }) => (
          <li key={text}>
            <p lang="en" className="text-lg leading-relaxed whitespace-pre-line">
              {text}
            </p>
            <p className="mt-1 leading-relaxed whitespace-pre-line text-muted-foreground">{translation}</p>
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
