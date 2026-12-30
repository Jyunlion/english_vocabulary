import { useEffect, useState } from 'react'
import { Bookmark, Check, Copy, Undo2 } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Highlighted } from '@/components/word/highlighted'
import { ReadAloudButton } from '@/components/word/read-aloud-button'
import { shortDayLabel } from '@/features/learned/day-label'
import { copyText } from '@/lib/copy-text'
import { studyDay } from '@/lib/kept-today'
import { cn } from '@/lib/utils'
import { useReadings } from './api'
import { keptWordIn, newestFirst, useKeepSentence, type KeptSentence } from './kept-sentences'

const confirmedMs = 2500

type Copied = { id: string; isDone: boolean }

type KeptSentenceListProps = { sentences: KeptSentence[]; isSplit?: boolean; namesSource?: boolean; onDropped?: () => void }

export function KeptSentenceList({ sentences, isSplit = false, namesSource = false, onDropped }: KeptSentenceListProps) {
  const { keep, drop } = useKeepSentence()
  const [dropped, setDropped] = useState<KeptSentence[]>([])
  const [copied, setCopied] = useState<Copied | null>(null)
  const isKept = ({ id }: KeptSentence) => sentences.some((sentence) => sentence.id === id)
  const rows = newestFirst([...sentences, ...dropped.filter((sentence) => !isKept(sentence))])

  useEffect(() => {
    if (!copied?.isDone) return
    const timer = setTimeout(() => setCopied(null), confirmedMs)
    return () => clearTimeout(timer)
  }, [copied])

  if (rows.length === 0) return null
  return (
    <>
      <p role="status" className="sr-only">
        {copied?.isDone && '複製好了'}
      </p>
      <ul className={cn('border-t', isSplit && rows.length > 1 && 'lg:grid lg:grid-cols-2 lg:gap-x-10 xl:gap-x-14')}>
        {rows.map((sentence) =>
          isKept(sentence) ? (
            <SentenceRow
              key={sentence.id}
              sentence={sentence}
              copied={copied?.id === sentence.id ? copied : null}
              namesSource={namesSource}
              onCopy={async () => setCopied({ id: sentence.id, isDone: await copyText(sentence.text) })}
              onDrop={() => {
                setDropped([...dropped.filter(({ id }) => id !== sentence.id), sentence])
                drop(sentence.id)
                onDropped?.()
              }}
            />
          ) : (
            <li key={sentence.id} className="flex items-center gap-3 border-b py-1.5 text-muted-foreground">
              <span lang="en" className="min-w-0 flex-1 truncate line-through">
                {sentence.text}
              </span>
              <Button variant="ghost" className="-mr-3 h-11 text-base text-foreground" onClick={() => {
                setDropped(dropped.filter(({ id }) => id !== sentence.id))
                keep(sentence, sentence)
              }}>
                <Undo2 aria-hidden className="size-5" />
                復原
              </Button>
            </li>
          ),
        )}
      </ul>
    </>
  )
}

type SentenceRowProps = { sentence: KeptSentence; copied: Copied | null; namesSource: boolean; onCopy: () => void; onDrop: () => void }

function SentenceRow({ sentence: { text, translation, source, keptAt }, copied, namesSource, onCopy, onDrop }: SentenceRowProps) {
  const { data: readings = [] } = useReadings()
  const reading = readings.find(({ title }) => title === source)
  const day = studyDay(keptAt ? new Date(keptAt) : undefined)
  return (
    <li className="reveals flex flex-col border-b pt-4 pb-1">
      <p lang="en" className="text-xl leading-snug whitespace-pre-line wrap-anywhere [&_strong]:no-underline">
        <Highlighted example={{ text, focus: reading ? [] : keptWordIn(text, source) }} />
      </p>
      {translation && <p className="mt-1 text-muted-foreground whitespace-pre-line">{translation}</p>}
      <div className="mt-auto flex flex-wrap items-center gap-1">
        <div className="flex min-w-0 flex-[1_1_7rem] items-center gap-2.5 text-sm text-muted-foreground">
          <Link
            to={reading ? `/readings/${reading.id}` : `/book?q=${encodeURIComponent(source)}`}
            className={cn('min-h-11 content-center underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50', !namesSource && 'truncate')}
          >
            <span lang="en">{source}</span>
            {namesSource && reading && ` ${reading.translation}`}
          </Link>
          <time dateTime={day} className="shrink-0 tabular-nums">
            {shortDayLabel(day, studyDay())}
          </time>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <Button variant="ghost" size="icon" className="revealed size-11 rounded-full text-muted-foreground" aria-label="不留這一句了" onClick={onDrop}>
            <Bookmark aria-hidden className="size-5 fill-current" />
          </Button>
          <ReadAloudButton text={text} isIconOnly />
          <Button variant="ghost" className="-mr-3 h-11 min-w-[6.5rem] justify-end px-3 text-base" onClick={onCopy}>
            {copied?.isDone ? <Check aria-hidden className="size-5" strokeWidth={3} /> : <Copy aria-hidden className="size-5" />}
            {copied?.isDone ? '已複製' : '複製'}
          </Button>
        </div>
      </div>
      {copied?.isDone === false && (
        <p role="alert" className="pb-3">
          瀏覽器不讓網站複製，請長按句子選取
        </p>
      )}
    </li>
  )
}
