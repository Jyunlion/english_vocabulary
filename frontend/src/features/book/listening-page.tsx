import { useEffect, useRef, useState } from 'react'
import { Play, Square, Volume2 } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { ChoiceCells, type Choice } from '@/components/choice-cells'
import { RevealButton } from '@/components/reveal-button'
import { Button } from '@/components/ui/button'
import { readingPath } from '@/features/learned/kept-practice'
import { footerButton, roundFooter } from '@/features/learned/question-stage'
import { RoundFrame } from '@/features/study/round-frame'
import { RoundHeader } from '@/features/study/round-header'
import { keep, kept } from '@/lib/kept-today'
import { canReadAloud, readingRate, readsSlowly, setReadsSlowly, slowRate, useReadAloud } from '@/lib/use-read-aloud'
import { cn } from '@/lib/utils'
import { sheetsOf } from './genre'
import { LengthWave } from './length-wave'
import { hasRecap } from './stories'
import { fromListening, useReading, type Reading } from './api'

const storageKey = 'heard-reading'
const speeds: Choice<'usual' | 'slow'>[] = [
  { value: 'usual', label: '1x', spoken: '原來的速度', className: 'tabular-nums' },
  { value: 'slow', label: '慢', spoken: '慢一點' },
]

type Place = { readingId: number; paragraph: number }

function keptParagraph(readingId: number) {
  const place = kept<Place>(storageKey)
  return place?.readingId === readingId ? place.paragraph : 0
}

export function ListeningPage() {
  const { readingId = '' } = useParams()
  const reading = useReading(readingId)
  const leaveTo = readingPath(readingId)
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      {reading.data ? (
        <>
          <RoundHeader leaveTo={leaveTo} label="聽到哪裡" done={0} total={0} remaining={null} onUndo={null} />
          <Listening key={reading.data.id} reading={reading.data} />
        </>
      ) : (
        <RoundFrame query={reading} leaveTo={leaveTo} />
      )}
    </main>
  )
}

function Listening({ reading }: { reading: Reading }) {
  const { id, title, paragraphs, questions = [] } = reading
  const { read, stop, reading: playing, failed } = useReadAloud()
  const [isSlow, setIsSlow] = useState(readsSlowly)
  const [resumeAt, setResumeAt] = useState(() => keptParagraph(id))
  const lastToRead = useRef(0)
  const [shown, setShown] = useState<number[]>([])
  const texts = paragraphs.map(({ text }) => text)
  const startsWithRecap = paragraphs.length > 1 && hasRecap(paragraphs[0])
  const nameOf = (index: number) => (startsWithRecap && index === 0 ? '前情提要' : `第 ${index + (startsWithRecap ? 0 : 1)} 段`)
  const lines = sheetsOf(reading).flatMap(({ shapes }) => shapes)
  const lengths = lines.map(({ speaker, body }, index) => (speaker ? body : texts[index]).length)
  const longest = Math.max(...lengths)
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

  function changeSpeed(slowly: boolean) {
    setIsSlow(slowly)
    setReadsSlowly(slowly)
    if (playing !== null) play(playing, lastToRead.current, slowly)
  }

  function toggleShown(index: number) {
    setShown(shown.includes(index) ? shown.filter((other) => other !== index) : [...shown, index])
  }

  return (
    <>
      <div className="above-footer @container/listening flex flex-1 flex-col bg-field px-5 pt-[clamp(0.25rem,2.8dvh,1.5rem)] sm:px-8">
        <h1 lang="en" className="text-[clamp(2rem,10vw,3rem)] leading-[1.1] font-bold text-balance wrap-anywhere @max-[16rem]/listening:text-2xl">
          {title}
        </h1>
        {(failed || !canReadAloud) && (
          <p role="alert" className="mt-4 text-destructive">
            這台裝置現在念不出英文。可以到系統設定確認有沒有英文語音。
          </p>
        )}
        <div className="mt-auto flex flex-wrap items-stretch gap-3 pt-6 pb-3 @max-[16rem]/listening:pt-3">
          <ChoiceCells label="速度" className="grid grid-cols-2 *:min-w-14" choices={speeds} chosen={isSlow ? 'slow' : 'usual'} onChoose={(speed) => changeSpeed(speed === 'slow')} />
          {canResume && (
            <Button variant="outline" className="h-auto min-h-11.5 px-4 text-base" disabled={!canReadAloud} onClick={() => play(0)}>
              從頭聽
            </Button>
          )}
        </div>
        <ol className="pt-1 pb-4">
          {texts.map((text, index) => (
            <li key={index} className="@container border-t border-foreground/15">
              <div className={cn('grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-2 py-1', playing === index && '-mx-3 bg-primary px-3 text-primary-foreground')}>
                <p className="flex flex-wrap items-baseline gap-x-2 self-end @max-[19rem]:self-center" aria-current={playing === index || undefined}>
                  {lines[index].speaker && (
                    <span lang="en" className="text-lg font-bold wrap-anywhere">
                      {lines[index].speaker.name}
                    </span>
                  )}
                  <span className={cn('whitespace-nowrap', lines[index].speaker ? 'text-sm' : 'text-lg @max-[16rem]/listening:text-base', lines[index].speaker && playing !== index && 'text-muted-foreground', playing === index && 'font-bold')}>{nameOf(index)}</span>
                  {playing === index && <strong className="font-normal">正在念</strong>}
                </p>
                <LengthWave length={lengths[index]} longest={longest} className={cn('row-start-2 mb-1 self-start @max-[19rem]:col-span-full', playing !== index && 'text-muted-foreground')} />
                <RevealButton isOpen={shown.includes(index)} className={cn('row-span-2 ml-0 h-12 @max-[19rem]:row-span-1 @max-[16rem]/listening:px-1 @max-[16rem]/listening:has-[>svg]:px-1', playing === index && 'text-primary-foreground hover:bg-background/15 hover:text-primary-foreground')} onClick={() => toggleShown(index)}>
                  {shown.includes(index) ? '收起' : '看文字'}
                  <span className="sr-only">，{nameOf(index)}</span>
                </RevealButton>
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn('row-span-2 size-12 rounded-full hover:bg-foreground/5 @max-[19rem]:row-span-1', playing === index && 'hover:bg-background/15 hover:text-primary-foreground')}
                  disabled={!canReadAloud}
                  aria-label={`${playing === index ? '停止' : '聽這段'}，${nameOf(index)}`}
                  title={playing === index ? '停止' : '聽這段'}
                  onClick={() => (playing === index ? pause() : play(index, index))}
                >
                  {playing === index ? <Square className="size-5" fill="currentColor" /> : <Volume2 className="size-5" />}
                </Button>
              </div>
              {shown.includes(index) && (
                <p lang="en" className="pt-2 pb-4 text-lg leading-relaxed break-words">
                  {text}
                </p>
              )}
            </li>
          ))}
        </ol>
      </div>
      <footer className={cn(roundFooter, 'flex flex-wrap gap-3 bg-field')}>
        <Button variant={hasHeard && questions.length > 0 ? 'outline' : 'default'} className={cn(footerButton, 'flex-[5_1_6rem] gap-1.5 leading-snug has-[>svg]:px-2')} disabled={!canReadAloud} onClick={() => (isPlaying ? pause() : play(canResume ? resumeAt : 0))}>
          {isPlaying ? <Square className="size-5" fill="currentColor" /> : <Play className="size-5" fill="currentColor" />}
          {isPlaying ? '停止' : canResume ? <ResumeFrom name={nameOf(resumeAt)} /> : '從頭聽'}
        </Button>
        {questions.length > 0 && (
          <Button asChild variant={hasHeard ? 'default' : 'outline'} className={footerButton}>
            <Link to={`${readingPath(id)}/questions`} state={fromListening}>
              做 {questions.length} 題
            </Link>
          </Button>
        )}
      </footer>
    </>
  )
}

function ResumeFrom({ name }: { name: string }) {
  return (
    <span>
      <span className="inline-block">從{name}</span>
      <span className="inline-block">接著聽</span>
    </span>
  )
}
