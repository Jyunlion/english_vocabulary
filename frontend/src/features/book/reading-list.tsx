import type { MouseEvent, ReactNode } from 'react'
import { ChevronDown, ChevronRight, Lock, Plus } from 'lucide-react'
import { Link } from 'react-router'
import { DoneMark } from '@/components/done-mark'
import { IconLine } from '@/components/icon-line'
import { KeptDetails } from '@/components/kept-details'
import { keptSummary, useSummary } from '@/lib/summary'
import { cn } from '@/lib/utils'
import { dayLabel } from '@/features/learned/day-label'
import { studyDay } from '@/lib/kept-today'
import { savedPlace } from './reading-place'
import { finishedDay, latestFirst, roundedWords } from './reading-record'
import { isEpisode, serialTitle, shownEpisodes, splitByKind } from './stories'
import { StoryToRead } from './story-to-read'
import { useReadings, type ReadingTitle } from './api'
import { useHasStories } from './use-has-stories'

export function ReadingLists() {
  const hasStories = useHasStories()
  const { data: readings = [] } = useReadings()
  const { data: summary = keptSummary() } = useSummary()
  const extra = readings.filter((reading) => reading.extra)
  const own = readings.filter((reading) => reading.own)
  const liked = readings.filter((reading) => reading.liked)
  const book = readings.filter((reading) => !reading.extra && !reading.own)
  if (!hasStories) return null
  return (
    <section className="mb-10">
      <h2 id="stories" tabIndex={-1} className="mb-3 scroll-mt-4 text-xl font-bold outline-none">短文</h2>
      <StoryToRead readings={readings} />
      <div className="grid grid-flow-row-dense grid-cols-2 pr-px pb-px sm:grid-cols-3">
        <ReadingList title="喜歡的短文" readings={liked} isChosen />
        <ReadingList title="書裡的短文" readings={book} />
        {splitByKind(extra).map(({ title, note, stories, isModel }) => isModel ? <ReadingList key={title} title={title} note={note} readings={stories} isModel /> : (
          <ReadingList
            key={title}
            title={title}
            note={note}
            readings={title === serialTitle ? shownEpisodes(stories) : stories}
            total={stories.length}
            learnedThroughPage={summary?.learnedThroughPage ?? (title === serialTitle ? 0 : undefined)}
          />
        ))}
        <ReadingList title="我的文章" readings={own} />
      </div>
      <Link
        to="/articles/new"
        className="mt-3 flex min-h-12 items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <Plus aria-hidden className="size-5 shrink-0" />
        <span className="flex-1">貼上自己找的英文文章</span>
        <ChevronRight aria-hidden className="size-5 shrink-0" />
      </Link>
    </section>
  )
}

const longListSize = 10

function holdPlace({ currentTarget: shelf }: MouseEvent<HTMLElement>) {
  const { top } = shelf.getBoundingClientRect()
  requestAnimationFrame(() => {
    const moved = shelf.getBoundingClientRect().top - top
    if (moved !== 0) window.scrollBy(0, moved)
  })
}

type ReadingListProps = { title: string; note?: string; readings: ReadingTitle[]; total?: number; learnedThroughPage?: number; isChosen?: boolean; isModel?: boolean }

function ReadingList({ title, note, readings, total = readings.length, isChosen = false, isModel = false, learnedThroughPage = Infinity }: ReadingListProps) {
  if (readings.length === 0) return null
  const done = readings.filter((reading) => reading.finished)
  const finished = title === serialTitle ? done : latestFirst(done)
  const isLong = readings.length > longListSize
  const foldsFinished = !isChosen && !isModel && isLong && finished.length > 0
  const unfolded = foldsFinished ? readings.filter((reading) => !reading.finished) : readings
  const later = isLong ? unfolded.filter((reading) => !reading.finished && !isEpisode(reading) && reading.page > learnedThroughPage) : []
  const foldsLater = later.length > 0 && later.length < unfolded.length
  const listed = foldsLater ? unfolded.filter((reading) => !later.includes(reading)) : unfolded
  const share = isChosen ? 0 : finished.length / total
  return (
    <KeptDetails
      name={title}
      className="group min-w-0 open:col-span-full open:pb-6"
      summary={
        <summary
          className="relative isolate -mr-px -mb-px flex h-full min-h-16 cursor-pointer list-none flex-col justify-between border px-3 py-2 leading-snug outline-none group-open:z-10 group-open:h-auto group-open:border-foreground group-open:outline-2 group-open:-outline-offset-2 group-open:outline-foreground hover:z-10 hover:border-foreground focus-visible:z-20 focus-visible:ring-[3px] focus-visible:ring-ring/50"
          onClick={holdPlace}
        >
          <span aria-hidden className="absolute inset-y-0 left-0 -z-10 bg-field" style={{ width: `${100 * share}%` }} />
          <span>
            <h3 className="font-bold">{title}</h3>
            {note && <p className="text-sm text-muted-foreground">{note}</p>}
          </span>
          <span className="mt-1 flex items-center gap-2 text-sm text-muted-foreground tabular-nums">
            {!isChosen && <span className="sr-only">讀過 {finished.length} / {total} 篇</span>}
            <span aria-hidden={!isChosen} className="flex-1">{isChosen ? `${total} 篇` : finished.length < total ? `${finished.length} / ${total}` : total}</span>
            {!isChosen && finished.length >= total && <DoneMark />}
            <ChevronDown aria-hidden className="size-4 shrink-0 group-open:rotate-180" />
          </span>
        </summary>
      }
    >
      {foldsFinished && (
        <FoldedStories name={`${title} finished`} mark={<DoneMark />} label={`讀過的 ${finished.length} 篇`} readings={finished} />
      )}
      {listed.length > 0 && <StoryRows readings={listed} learnedThroughPage={learnedThroughPage} />}
      {foldsLater && <FoldedStories name={`${title} later`} mark={<StoryMark status="later" />} label={`之後再讀的 ${later.length} 篇`} readings={later} learnedThroughPage={learnedThroughPage} />}
      {total > readings.length && <IconLine Icon={Lock} className="mt-3 text-muted-foreground">還有 {total - readings.length} 集</IconLine>}
    </KeptDetails>
  )
}

export function StoryRows({ readings, learnedThroughPage }: { readings: ReadingTitle[]; learnedThroughPage?: number }) {
  return (
    <ul className="border-t">
      {readings.map((reading) => (
        <li key={reading.id} className="border-b">
          <ReadingLink reading={reading} learnedThroughPage={learnedThroughPage} />
        </li>
      ))}
    </ul>
  )
}

type FoldedStoriesProps = { name: string; mark: ReactNode; label: string; readings: ReadingTitle[]; learnedThroughPage?: number }

function FoldedStories({ name, mark, label, readings, learnedThroughPage }: FoldedStoriesProps) {
  return (
    <KeptDetails
      name={name}
      className="group/fold border-b"
      summary={
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 text-muted-foreground outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
          {mark}
          <span className="flex-1 group-open/fold:font-bold group-open/fold:text-foreground">{label}</span>
          <ChevronDown aria-hidden className="size-5 shrink-0 group-open/fold:rotate-180" />
        </summary>
      }
    >
      <div className="[&_li:last-child]:border-b-0">
        <StoryRows readings={readings} learnedThroughPage={learnedThroughPage} />
      </div>
    </KeptDetails>
  )
}

type StoryStatus = 'finished' | 'started' | 'ready' | 'later' | 'closed'

function StoryMark({ status }: { status: StoryStatus }) {
  if (status === 'finished') return <DoneMark />
  if (status === 'closed') return <Lock aria-hidden className="size-5 shrink-0 p-0.5" />
  return (
    <span
      aria-hidden
      className={cn(
        'block size-5 shrink-0 rounded-full border-2',
        status === 'later' ? 'border-dashed border-muted-foreground' : 'border-foreground',
        status === 'started' && 'bg-[linear-gradient(to_right,var(--foreground)_50%,transparent_50%)]',
      )}
    />
  )
}

function statusOf(reading: ReadingTitle, learnedThroughPage: number): StoryStatus {
  if (reading.finished) return 'finished'
  if (reading.page > learnedThroughPage) return isEpisode(reading) ? 'closed' : 'later'
  return savedPlace(reading.id) > 0 ? 'started' : 'ready'
}

function ReadingLink({ reading, learnedThroughPage = Infinity }: { reading: ReadingTitle; learnedThroughPage?: number }) {
  const { id, title, translation, page, finished, wordsLeft = 0, opening } = reading
  const status = statusOf(reading, learnedThroughPage)
  const about = (
    <>
      <span className="mt-0.75">
        <StoryMark status={status} />
      </span>
      <span className="min-w-0 flex-1">
        <span lang="en" className={cn('block text-lg leading-snug font-bold wrap-anywhere', (status === 'later' || status === 'closed') && 'text-muted-foreground')}>
          {title}
        </span>
        <span className="block leading-snug">{translation}</span>
        {!finished && opening && <span className="line-clamp-1 text-sm text-muted-foreground">{opening}</span>}
        <span className="flex flex-wrap gap-x-3 text-sm text-muted-foreground tabular-nums">
          {status === 'ready' && learnedThroughPage < Infinity && <span className="sr-only">現在就能讀</span>}
          {status === 'closed' && <span>{wordsLeft > 0 ? `再學 ${wordsLeft} 個單字就能讀` : `學到第 ${page} 頁就能讀`}</span>}
          {status === 'later' && <span>學完第 {page} 頁再讀</span>}
          {status === 'started' && <span>讀到一半</span>}
          {finished && <span>{reading.finishedAt ? `${dayLabel(finishedDay(reading), studyDay())}讀完` : '讀過了'}</span>}
          <StorySize reading={reading} />
        </span>
      </span>
    </>
  )
  if (status === 'closed') return <div className="flex gap-3 py-2">{about}</div>
  return (
    <Link to={`/readings/${id}`} className="flex gap-3 py-2 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
      {about}
      <ChevronRight aria-hidden className="size-5 shrink-0 self-center" />
    </Link>
  )
}

function StorySize({ reading }: { reading: ReadingTitle }) {
  const { questionCount = 0, gapCount = 0, questionsRight = null, gapsRight = null } = reading
  const words = roundedWords(reading)
  return (
    <>
      {words > 0 && <span>約 {words} 字</span>}
      {questionCount > 0 && <Exercise name="閱讀測驗" count={questionCount} unit="題" right={questionsRight} />}
      {gapCount > 0 && <Exercise name="段落填空" count={gapCount} unit="格" right={gapsRight} />}
    </>
  )
}

function Exercise({ name, count, unit, right }: { name: string; count: number; unit: string; right: number | null }) {
  if (right === null) return <span>{name} {count} {unit}</span>
  return (
    <span>
      <span className="sr-only">{name} {count} {unit}，第一次對 {right} {unit}</span>
      <span aria-hidden>{name} <b className="text-foreground">{right}</b> / {count}</span>
    </span>
  )
}
