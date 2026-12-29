import { ChevronDown, ChevronRight, Lock, Plus } from 'lucide-react'
import { Link } from 'react-router'
import { IconLine } from '@/components/icon-line'
import { KeptDetails } from '@/components/kept-details'
import { ProgressFigure } from '@/components/progress-figure'
import { keptSummary, useSummary } from '@/lib/summary'
import { dayLabel } from '@/features/learned/day-label'
import { studyDay } from '@/lib/kept-today'
import { savedPlace } from './reading-place'
import { detailsOf, finishedDay, latestFirst } from './reading-record'
import { isEpisode, scoredExercisesIn, serialTitle, shownEpisodes, splitByKind } from './stories'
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
      <div className="border-t">
      <ReadingList title="喜歡的短文" readings={liked} isChosen />
      <ReadingList title="書裡的短文" readings={book} />
      {splitByKind(extra).map(({ title, note, stories, isModel }) => isModel ? <ReadingList key={title} title={title} note={note} readings={stories} isModel /> : (
        <ReadingList
          key={title}
          title={title}
          note={note}
          readings={title === serialTitle ? shownEpisodes(stories) : stories}
          total={stories.length}
          marksReady={(summary?.notIntroduced ?? 0) > 0}
          learnedThroughPage={summary?.learnedThroughPage ?? (title === serialTitle ? 0 : undefined)}
        />
      ))}
      <ReadingList title="我的文章" readings={own} />
      <Link
        to="/articles/new"
        className="flex min-h-12 items-center gap-3 border-b outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <span className="flex-1">貼上自己找的英文文章</span>
        <Plus aria-hidden className="size-5 shrink-0" />
      </Link>
      </div>
    </section>
  )
}

const longListSize = 10

type ReadingListProps = { title: string; note?: string; readings: ReadingTitle[]; total?: number; marksReady?: boolean; learnedThroughPage?: number; isChosen?: boolean; isModel?: boolean }

function ReadingList({ title, note, readings, total = readings.length, marksReady = false, isChosen = false, isModel = false, learnedThroughPage = Infinity }: ReadingListProps) {
  if (readings.length === 0) return null
  const done = readings.filter((reading) => reading.finished)
  const finished = title === serialTitle ? done : latestFirst(done)
  const foldsFinished = !isChosen && !isModel && readings.length > longListSize && finished.length > 0
  const listed = foldsFinished ? readings.filter((reading) => !reading.finished) : readings
  return (
    <KeptDetails
      name={title}
      className="group border-b"
      summary={
        <summary className="flex min-h-12 cursor-pointer list-none flex-wrap items-center gap-x-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <div className="min-w-[5em] flex-1 py-1.5">
            <h3 className="group-open:font-bold">{title}</h3>
            {note && <p className="text-muted-foreground">{note}</p>}
          </div>
          <span className="ml-auto flex items-center gap-3 py-1">
            {isChosen ? <span className="text-muted-foreground">{total} 篇</span> : <ProgressFigure spoken={`讀過 ${finished.length} / ${total} 篇`} done={finished.length} total={total} />}
            <ChevronDown aria-hidden className="size-5 shrink-0 group-open:rotate-180" />
          </span>
        </summary>
      }
    >
      {foldsFinished && (
        <KeptDetails
          name={`${title} finished`}
          className="group/finished ml-4 border-t"
          summary={
            <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <span className="flex-1 group-open/finished:font-bold">讀過的 {finished.length} 篇</span>
              <ChevronDown aria-hidden className="size-5 shrink-0 group-open/finished:rotate-180" />
            </summary>
          }
        >
          <ul className="ml-4 border-t">
            {finished.map((reading) => (
              <li key={reading.id} className="border-b last:border-b-0">
                <ReadingLink reading={reading} />
              </li>
            ))}
          </ul>
        </KeptDetails>
      )}
      <ul className="mb-4 ml-4 border-t">
        {listed.map((reading) => (
          <li key={reading.id} className="border-b last:border-b-0">
            <ReadingLink reading={reading} learnedThroughPage={learnedThroughPage} marksReady={marksReady} />
          </li>
        ))}
      </ul>
      {total > readings.length && <IconLine Icon={Lock} className="mb-4 ml-4 text-muted-foreground">還有 {total - readings.length} 集</IconLine>}
    </KeptDetails>
  )
}

export function ReadingLink({ reading, learnedThroughPage = Infinity, marksReady = false }: { reading: ReadingTitle; learnedThroughPage?: number; marksReady?: boolean }) {
  const { id, title, translation, page, finished, wordsLeft = 0, opening } = reading
  const details = detailsOf(reading, scoredExercisesIn(reading))
  if (isEpisode(reading) && !finished && page > learnedThroughPage) {
    return (
      <div className="py-4 text-muted-foreground">
        <span lang="en" className="block text-lg font-bold">
          {title}
        </span>
        {translation}
        <span className="flex items-center gap-2">
          <Lock aria-hidden className="size-4 shrink-0" />
          {wordsLeft > 0 ? `再學 ${wordsLeft} 個單字就能讀` : `學到第 ${page} 頁就能讀`}</span>
      </div>
    )
  }
  return (
    <Link to={`/readings/${id}`} className="flex items-center gap-3 py-4 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
      <span className="min-w-0 flex-1">
        <span lang="en" className="block text-lg font-bold">
          {title}
      </span>
      {translation}
      {!finished && opening && <span className="block">{opening}</span>}
      {finished && <span className="block text-muted-foreground">{reading.finishedAt ? `${dayLabel(finishedDay(reading), studyDay())}讀完` : '讀過了'}</span>}
      {details && <span className="block text-muted-foreground">{details}</span>}
      {!finished && savedPlace(id) > 0 && <span className="block text-muted-foreground">讀到一半</span>}
      {!finished && marksReady && page <= learnedThroughPage && <span className="block font-bold">現在就能讀</span>}
      {!finished && page > learnedThroughPage && (
        <span className="block text-muted-foreground">學完第 {page} 頁再讀</span>
      )}
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0" />
    </Link>
  )
}
