import { useId, useRef, type ReactNode } from 'react'
import { Bookmark, Check, ChevronDown, ChevronRight, CircleHelp, Lock, Plus, TextCursorInput, Trash2, type LucideIcon } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { DoneMark } from '@/components/done-mark'
import { IconLine } from '@/components/icon-line'
import { PartlyMark } from '@/components/partly-mark'
import { KeptDetails } from '@/components/kept-details'
import { RowLink } from '@/components/row-link'
import { keptSummary, useSummary } from '@/lib/summary'
import { cn } from '@/lib/utils'
import { dayLabel, shortDayLabel } from '@/features/learned/day-label'
import { studyDay } from '@/lib/kept-today'
import { useKeptSentences } from './kept-sentences'
import { KindIcon } from './kind-icon'
import { LengthMark } from './length-mark'
import { savedPlace } from './reading-place'
import { finishedDay, latestFirst } from './reading-record'
import { isEpisode, serialTitle, shownEpisodes, splitByKind } from './stories'
import { StoryToRead } from './story-to-read'
import { useDeletedReadings, useReadings, type ReadingTitle } from './api'
import { DeletedArticle } from './delete-article'
import { openTile, tileCell, tilePanel } from './tiles'
import { useHeldPlace } from './use-held-place'
import { useHasStories } from './use-has-stories'

export function ReadingLists() {
  const [params, setParams] = useSearchParams()
  const tiles = useRef<HTMLUListElement>(null)
  const open = params.get('list')
  const holdPlace = useHeldPlace(tiles, open, shownOfList)
  const hasStories = useHasStories()
  const { data: readings = [] } = useReadings()
  const deleted = useDeletedReadings()
  const { data: kept = [] } = useKeptSentences()
  const { data: summary = keptSummary() } = useSummary()
  const extra = readings.filter((reading) => reading.extra)
  const own = readings.filter((reading) => reading.own)
  const liked = readings.filter((reading) => reading.liked)
  const book = readings.filter((reading) => !reading.extra && !reading.own)
  if (!hasStories && kept.length === 0) return null

  function shelf(title: string) {
    return {
      title,
      isOpen: title === open,
      onToggle: (tile: HTMLElement) => {
        holdPlace(tile)
        setParams((params) => {
          if (title === open) params.delete('list')
          else params.set('list', title)
          return params
        }, { replace: true })
      },
    }
  }

  return (
    <section className="mb-10">
      <h2 id="stories" tabIndex={-1} className="mb-3 scroll-mt-4 text-xl font-bold outline-none">短文</h2>
      <StoryToRead readings={readings} />
      {kept.length > 0 && (
        <RowLink to="/sentences" Icon={Bookmark} figure={`${kept.length} 句`} className="mb-6 border-t">
          留下來的句子
        </RowLink>
      )}
      <ul ref={tiles} className="grid grid-flow-row-dense grid-cols-2 pr-px pb-px sm:grid-cols-3">
        <ReadingList {...shelf('喜歡的短文')} readings={liked} isChosen />
        <ReadingList {...shelf('書裡的短文')} readings={book} />
        {splitByKind(extra).map(({ title, note, stories, isModel }) => isModel ? <ReadingList key={title} {...shelf(title)} note={note} readings={stories} isModel /> : (
          <ReadingList
            key={title}
            {...shelf(title)}
            note={note}
            readings={title === serialTitle ? shownEpisodes(stories) : stories}
            total={stories.length}
            learnedThroughPage={summary?.learnedThroughPage ?? (title === serialTitle ? 0 : undefined)}
          />
        ))}
        <ReadingList {...shelf('我的文章')} readings={own} deleted={deleted} />
      </ul>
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
const shownOfList = 260

type ReadingListProps = { title: string; isOpen: boolean; onToggle: (tile: HTMLElement) => void; note?: string; readings: ReadingTitle[]; total?: number; learnedThroughPage?: number; isChosen?: boolean; isModel?: boolean; deleted?: ReadingTitle[] }

function ReadingList({ title, isOpen, onToggle, note, readings, total = readings.length, isChosen = false, isModel = false, learnedThroughPage = Infinity, deleted = [] }: ReadingListProps) {
  const panelId = useId()
  if (readings.length + deleted.length === 0) return null
  const done = readings.filter((reading) => reading.finished)
  const finished = title === serialTitle ? done : latestFirst(done)
  const isLong = readings.length > longListSize
  const foldsFinished = !isChosen && !isModel && isLong && finished.length > 0
  const unfolded = foldsFinished ? readings.filter((reading) => !reading.finished) : readings
  const later = isLong ? unfolded.filter((reading) => !reading.finished && !isEpisode(reading) && reading.page > learnedThroughPage) : []
  const foldsLater = later.length > 0 && later.length < unfolded.length
  const listed = foldsLater ? unfolded.filter((reading) => !later.includes(reading)) : unfolded
  const share = isChosen || total === 0 ? 0 : finished.length / total
  return (
    <li className="contents">
      <h3 className="contents">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={isOpen ? panelId : undefined}
          data-chosen={isOpen || undefined}
          className={cn(tileCell, 'flex min-h-16 flex-col justify-between px-3 py-2 text-left leading-snug hover:z-10 hover:border-foreground', isOpen && openTile)}
          onClick={(event) => onToggle(event.currentTarget)}
        >
          <span aria-hidden className="absolute inset-y-0 left-0 -z-10 bg-field" style={{ width: `${100 * share}%` }} />
          <span>
            <span className="block font-bold">{title}</span>
            {note && <span className="block text-sm text-muted-foreground">{note}</span>}
            {deleted.length > 0 && (
              <span className="flex items-center gap-1.5 text-sm text-muted-foreground tabular-nums">
                <Trash2 aria-hidden className="size-4 shrink-0" />
                已刪除 {deleted.length} 篇
              </span>
            )}
          </span>
          <span className="mt-1 flex w-full items-center gap-2 text-sm text-muted-foreground tabular-nums">
            {!isChosen && total > 0 && <span className="sr-only">讀過 {finished.length} / {total} 篇</span>}
            <span aria-hidden={!isChosen} className="flex-1">{isChosen ? `${total} 篇` : finished.length < total ? `${finished.length} / ${total}` : total > 0 && total}</span>
            {!isChosen && total > 0 && finished.length >= total && <DoneMark />}
            <ChevronDown aria-hidden className={cn('size-4 shrink-0', isOpen && 'rotate-180')} />
          </span>
        </button>
      </h3>
      {isOpen && (
        <div id={panelId} className={cn(tilePanel, 'border-b-0 pt-1 pl-2')}>
          {deleted.map((article) => (
            <DeletedArticle key={article.id} article={article} className="border-b py-1.5" />
          ))}
          {foldsFinished && (
            <FoldedStories name={`${title} finished`} mark={<DoneMark />} label={`讀過的 ${finished.length} 篇`} readings={finished} />
          )}
          {listed.length > 0 && <StoryRows isNested readings={listed} learnedThroughPage={learnedThroughPage} />}
          {foldsLater && <FoldedStories name={`${title} later`} mark={<StoryMark status="later" />} label={`之後再讀的 ${later.length} 篇`} readings={later} learnedThroughPage={learnedThroughPage} />}
          {total > readings.length && <IconLine Icon={Lock} className="mt-3 text-muted-foreground">還有 {total - readings.length} 集</IconLine>}
        </div>
      )}
    </li>
  )
}

export function StoryRows({ readings, isNested = false, learnedThroughPage }: { readings: ReadingTitle[]; isNested?: boolean; learnedThroughPage?: number }) {
  return (
    <ul className={isNested ? undefined : 'border-t'}>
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
          <span className="flex-1 group-open/fold:font-bold group-open/fold:text-foreground">{label}</span>
          {mark}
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
  if (status === 'started') return <PartlyMark />
  if (status === 'closed') return <Lock aria-hidden className="size-5 shrink-0 p-0.5" />
  return (
    <span
      aria-hidden
      className={cn(
        'block size-5 shrink-0 rounded-full border-2',
        status === 'later' ? 'border-dashed border-muted-foreground' : 'border-foreground',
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
  const isWaiting = status === 'later' || status === 'closed'
  const about = (
    <>
      <span className="mt-0.75 text-muted-foreground">
        <KindIcon reading={reading} />
      </span>
      <span className="min-w-0 flex-1">
        <span lang="en" className={cn('block text-lg leading-snug font-bold wrap-anywhere', isWaiting && 'text-muted-foreground')}>
          {title}
        </span>
        <span className="flex items-baseline gap-x-2.5 leading-snug">
          <span className="max-w-full shrink-0">{translation}</span>
          {!finished && opening && <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{opening}</span>}
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground tabular-nums">
          {status === 'ready' && learnedThroughPage < Infinity && <span className="sr-only">現在就能讀</span>}
          <StorySize reading={reading} />
          {status === 'closed' && <span>{wordsLeft > 0 ? `再學 ${wordsLeft} 個單字就能讀` : `學到第 ${page} 頁就能讀`}</span>}
          {status === 'later' && <span>學完第 {page} 頁再讀</span>}
          {status === 'started' && <span>讀到一半</span>}
          {finished && <FinishedDay reading={reading} />}
        </span>
      </span>
      <span className="self-center">
        <StoryMark status={status} />
      </span>
    </>
  )
  if (status === 'closed') return <div className="flex gap-2.5 py-2 pr-7.5">{about}</div>
  return (
    <Link to={`/readings/${id}`} className="flex gap-2.5 py-2 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
      {about}
      <ChevronRight aria-hidden className="size-5 shrink-0 self-center" />
    </Link>
  )
}

function FinishedDay({ reading }: { reading: ReadingTitle }) {
  if (!reading.finishedAt) return <span className="sr-only">讀過了</span>
  const day = finishedDay(reading)
  return (
    <>
      <span className="sr-only">{dayLabel(day, studyDay())}讀完</span>
      <span aria-hidden>{shortDayLabel(day, studyDay())}</span>
    </>
  )
}

function StorySize({ reading }: { reading: ReadingTitle }) {
  const { questionCount = 0, gapCount = 0, questionsRight = null, gapsRight = null } = reading
  return (
    <>
      <LengthMark reading={reading} />
      {questionCount > 0 && <Exercise Icon={CircleHelp} name="閱讀測驗" count={questionCount} unit="題" right={questionsRight} />}
      {gapCount > 0 && <Exercise Icon={TextCursorInput} name="段落填空" count={gapCount} unit="格" right={gapsRight} />}
    </>
  )
}

type ExerciseProps = { Icon: LucideIcon; name: string; count: number; unit: string; right: number | null }

function Exercise({ Icon, name, count, unit, right }: ExerciseProps) {
  const isDone = right !== null
  return (
    <span title={name}>
      <span className="sr-only">
        {name} {count} {unit}
        {isDone && `，第一次對 ${right} ${unit}`}
      </span>
      <span aria-hidden className={cn('flex items-center gap-1', isDone && 'text-foreground')}>
        <Icon className="size-4 shrink-0" />
        {isDone ? `${right} / ${count}` : count}
        {isDone && <Check className="size-4 shrink-0" strokeWidth={3} />}
      </span>
    </span>
  )
}
