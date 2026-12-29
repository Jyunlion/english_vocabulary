import { useEffect, useRef, useState } from 'react'
import { Square, Volume2 } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { RevealButton } from '@/components/reveal-button'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { readingPath } from '@/features/learned/kept-practice'
import { LeaveLink } from '@/features/study/leave-link'
import { keep, kept } from '@/lib/kept-today'
import { canReadAloud, readingRate, readsSlowly, setReadsSlowly, slowRate, useReadAloud } from '@/lib/use-read-aloud'
import { hasRecap } from './stories'
import { fromListening, useReading, type Reading } from './api'

const storageKey = 'heard-reading'

type Place = { readingId: number; paragraph: number }

function keptParagraph(readingId: number) {
  const place = kept<Place>(storageKey)
  return place?.readingId === readingId ? place.paragraph : 0
}

export function ListeningPage() {
  const { readingId = '' } = useParams()
  const reading = useReading(readingId)
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      <div className="px-3 pt-3">
        <LeaveLink to={readingPath(readingId)} />
      </div>
      <QueryState query={reading}>{(data) => <Listening key={data.id} reading={data} />}</QueryState>
    </main>
  )
}

function Listening({ reading: { id, title, paragraphs, questions = [] } }: { reading: Reading }) {
  const { read, stop, reading: playing, failed } = useReadAloud()
  const [isSlow, setIsSlow] = useState(readsSlowly)
  const [resumeAt, setResumeAt] = useState(() => keptParagraph(id))
  const lastToRead = useRef(0)
  const [shown, setShown] = useState<number[]>([])
  const texts = paragraphs.map(({ text }) => text)
  const startsWithRecap = paragraphs.length > 1 && hasRecap(paragraphs[0])
  const nameOf = (index: number) => (startsWithRecap && index === 0 ? '前情提要' : `第 ${index + (startsWithRecap ? 0 : 1)} 段`)
  const isPlaying = playing !== null
  const end = texts.length - 1
  const canResume = !isPlaying && resumeAt > 0 && resumeAt <= end
  const [hasPlayed, setHasPlayed] = useState(false)
  const hasHeard = hasPlayed && !isPlaying && !canResume && !failed

  useEffect(() => keep(storageKey, { readingId: id, paragraph: playing ?? resumeAt } satisfies Place), [id, playing, resumeAt])

  function play(first: number, last = end, slowly = isSlow) {
    lastToRead.current = last
    setHasPlayed(true)
    setResumeAt(last < end ? last + 1 : 0)
    read(texts, first, last, slowly ? slowRate : readingRate)
  }

  function pause() {
    setResumeAt(playing ?? resumeAt)
    stop()
  }

  function changeSpeed() {
    setIsSlow(!isSlow)
    setReadsSlowly(!isSlow)
    if (playing !== null) play(playing, lastToRead.current, !isSlow)
  }

  function toggleShown(index: number) {
    setShown(shown.includes(index) ? shown.filter((other) => other !== index) : [...shown, index])
  }

  return (
    <>
      <div className="flex-1">
        <section className="mt-3 bg-field px-5 py-8 sm:px-8">
          <h1 lang="en" className="text-2xl font-bold text-balance wrap-anywhere">
            {title}
          </h1>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button variant={hasHeard && questions.length > 0 ? 'outline' : 'default'} className="h-14 min-w-36 px-8 text-lg" disabled={!canReadAloud} onClick={() => (isPlaying ? pause() : play(canResume ? resumeAt : 0))}>
              {isPlaying ? <Square className="size-5" fill="currentColor" /> : <Volume2 className="size-5" />}
              {isPlaying ? '停止' : canResume ? `從${nameOf(resumeAt)}接著聽` : '從頭聽'}
            </Button>
            {canResume && (
              <Button variant="outline" className="h-14 px-6 text-lg" disabled={!canReadAloud} onClick={() => play(0)}>
                從頭聽
              </Button>
            )}
            <Button variant="outline" className="h-14 px-6 text-lg" aria-pressed={isSlow} onClick={changeSpeed}>
              {isSlow ? '改回原來的速度' : '念慢一點'}
            </Button>
          </div>
          {(failed || !canReadAloud) && (
            <p role="alert" className="mt-4 text-destructive">
              這台裝置現在念不出英文。可以到系統設定確認有沒有英文語音。
            </p>
          )}
        </section>
        <ol className="px-5 py-4 sm:px-8">
          {texts.map((text, index) => (
            <li key={index} className="border-b py-3 last:border-b-0">
              <div className="flex flex-wrap items-center gap-x-3">
                <span className="mr-auto text-lg" aria-current={playing === index || undefined}>
                  {nameOf(index)}{playing === index && <strong className="ml-2">正在念</strong>}
                </span>
                <RevealButton isOpen={shown.includes(index)} className="ml-0 h-12 text-foreground" onClick={() => toggleShown(index)}>
                  {shown.includes(index) ? '收起' : '看文字'}
                  <span className="sr-only">，{nameOf(index)}</span>
                </RevealButton>
                <Button variant="ghost" className="h-12 text-base" disabled={!canReadAloud} onClick={() => (playing === index ? pause() : play(index, index))}>
                  {playing === index ? <Square className="size-5" fill="currentColor" /> : <Volume2 className="size-5" />}
                  {playing === index ? '停止' : '聽這段'}
                  <span className="sr-only">，{nameOf(index)}</span>
                </Button>
              </div>
              {shown.includes(index) && (
                <p lang="en" className="pb-3 text-lg leading-relaxed break-words">
                  {text}
                </p>
              )}
            </li>
          ))}
        </ol>
      </div>
      {questions.length > 0 && (
        <footer className="sticky bottom-0 bg-background px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-8">
          <Button asChild variant={hasHeard ? 'default' : 'outline'} className="h-14 w-full text-lg">
            <Link to={`${readingPath(id)}/questions`} state={fromListening}>
              聽完了，做 {questions.length} 題
            </Link>
          </Button>
        </footer>
      )}
    </>
  )
}
