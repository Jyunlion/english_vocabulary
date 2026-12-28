import { ChevronDown, ChevronRight, Plus } from 'lucide-react'
import { Link } from 'react-router'
import { KeptDetails } from '@/components/kept-details'
import { keptSummary, useSummary } from '@/lib/summary'
import { dayLabel } from '@/features/learned/day-label'
import { studyDay } from '@/lib/kept-today'
import { useKeptSentences } from './kept-sentences'
import { savedPlace } from './reading-place'
import { detailsOf, finishedDay, latestFirst } from './reading-record'
import { isEpisode, scoredExercisesIn, serialTitle, shownEpisodes, splitByKind } from './stories'
import { useAffixes, useGuides, usePostponedWords, useReadings, type ReadingTitle } from './api'

export function ReadingLists() {
  const { data: readings = [] } = useReadings()
  const { data: summary = keptSummary() } = useSummary()
  const { data: affixes = [] } = useAffixes()
  const { data: guides = [] } = useGuides()
  const { data: kept = [] } = useKeptSentences()
  const { data: postponed = [] } = usePostponedWords()
  const extra = readings.filter((reading) => reading.extra)
  const own = readings.filter((reading) => reading.own)
  const liked = readings.filter((reading) => reading.liked)
  const book = readings.filter((reading) => !reading.extra && !reading.own)
  if (readings.length + affixes.length === 0 && (!summary || summary.wordCount === 0)) return null
  return (
    <div className="mb-8 border-t">
      {affixes.length > 0 && (
        <Link
          to="/affixes"
          className="flex min-h-14 items-center gap-3 border-b outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <span className="flex-1">字首字根一覽表</span>
          <span className="text-muted-foreground">{affixes.length} 個</span>
          <ChevronRight aria-hidden className="size-5 shrink-0" />
        </Link>
      )}
      {summary && summary.notIntroduced > 0 && (
        <Link to="/book/known" className="flex min-h-14 items-center gap-3 border-b outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <span className="flex-1">挑出早就會的單字</span>
          <ChevronRight aria-hidden className="size-5 shrink-0" />
        </Link>
      )}
      {postponed.length > 0 && (
        <Link to="/book/postponed" className="flex min-h-14 items-center gap-3 border-b outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <span className="flex-1">放到最後的單字</span>
          <span className="text-muted-foreground">{postponed.length} 個</span>
          <ChevronRight aria-hidden className="size-5 shrink-0" />
        </Link>
      )}
      {guides.length > 0 && (
        <KeptDetails
          name="guides"
          className="group border-b"
          summary={
            <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <h2 className="flex-1 group-open:font-bold">學習方法與使用說明</h2>
              <span className="text-muted-foreground">{guides.length} 篇</span>
              <ChevronDown aria-hidden className="size-5 shrink-0 group-open:rotate-180" />
            </summary>
          }
        >
          <ul className="mb-4 ml-4 border-t">
            {guides.map(({ id, title }) => (
              <li key={id} className="border-b last:border-b-0">
                <Link
                  to={`/guides/${id}`}
                  className="flex min-h-14 items-center py-3 text-lg outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  {title}
                </Link>
              </li>
            ))}
          </ul>
        </KeptDetails>
      )}
      {kept.length > 0 && (
        <Link to="/sentences" className="flex min-h-14 items-center gap-3 border-b outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <span className="flex-1">留下來的句子</span>
          <span className="text-muted-foreground">{kept.length} 句</span>
          <ChevronRight aria-hidden className="size-5 shrink-0" />
        </Link>
      )}
      <ReadingList title="喜歡的短文" readings={liked} isChosen />
      <ReadingList title="書裡的短文" readings={book} />
      {splitByKind(extra).map(({ title, note, stories, isModel }) => isModel ? <ReadingList key={title} title={title} note={note} readings={stories} isChosen /> : (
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
        className="flex min-h-14 items-center gap-3 border-b outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <span className="flex-1">貼上自己找的英文文章</span>
        <Plus aria-hidden className="size-5 shrink-0" />
      </Link>
    </div>
  )
}

const longListSize = 10

type ReadingListProps = { title: string; note?: string; readings: ReadingTitle[]; total?: number; marksReady?: boolean; learnedThroughPage?: number; isChosen?: boolean }

function ReadingList({ title, note, readings, total = readings.length, marksReady = false, isChosen = false, learnedThroughPage = Infinity }: ReadingListProps) {
  if (readings.length === 0) return null
  const done = readings.filter((reading) => reading.finished)
  const finished = title === serialTitle ? done : latestFirst(done)
  const foldsFinished = !isChosen && readings.length > longListSize && finished.length > 0
  const listed = foldsFinished ? readings.filter((reading) => !reading.finished) : readings
  return (
    <KeptDetails
      name={title}
      className="group border-b"
      summary={
        <summary className="flex min-h-14 cursor-pointer list-none flex-wrap items-center gap-x-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <div className="min-w-[5em] flex-1 py-2">
            <h2 className="group-open:font-bold">{title}</h2>
            {note && <p className="text-muted-foreground">{note}</p>}
          </div>
          <span className="text-muted-foreground">
            {isChosen ? `${total} 篇` : `讀過 ${finished.length} / ${total} 篇`}
          </span>
          <ChevronDown aria-hidden className="size-5 shrink-0 group-open:rotate-180" />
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
      {total > readings.length && <p className="mb-4 ml-4">後面還有 {total - readings.length} 集，讀完一集才列出下一集。</p>}
    </KeptDetails>
  )
}

export function ReadingLink({ reading, learnedThroughPage = Infinity, marksReady = false }: { reading: ReadingTitle; learnedThroughPage?: number; marksReady?: boolean }) {
  const { id, title, translation, page, finished, wordsLeft = 0, opening } = reading
  const details = detailsOf(reading, scoredExercisesIn(reading))
  if (isEpisode(reading) && !finished && page > learnedThroughPage) {
    return (
      <div className="py-4">
        <span lang="en" className="block text-lg font-bold">
          {title}
        </span>
        {translation}
        <span className="block text-muted-foreground">{wordsLeft > 0 ? `再學 ${wordsLeft} 個單字就能讀` : `學到第 ${page} 頁就能讀`}</span>
      </div>
    )
  }
  return (
    <Link to={`/readings/${id}`} className="block py-4 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
      <span lang="en" className="block text-lg font-bold">
        {title}
      </span>
      {translation}
      {!finished && opening && <span className="block">{opening}</span>}
      {finished && <span className="block text-muted-foreground">{reading.finishedAt ? `${dayLabel(finishedDay(reading), studyDay())}讀完` : '讀過了'}</span>}
      {details && <span className="block text-muted-foreground">{details}</span>}
      {!finished && savedPlace(id) > 0 && <span className="block text-muted-foreground">讀到一半</span>}
      {!finished && marksReady && page <= learnedThroughPage && <span className="block font-bold">{isEpisode(reading) ? '現在就能讀' : '單字都學過了，現在就能讀'}</span>}
      {!finished && page > learnedThroughPage && (
        <span className="block text-muted-foreground">有些單字還沒學，學完第 {page} 頁再讀比較輕鬆</span>
      )}
    </Link>
  )
}
