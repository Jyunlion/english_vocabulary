import { ChevronDown } from 'lucide-react'
import { Link } from 'react-router'
import { useSummary } from '@/lib/summary'
import { useReadings, type ReadingTitle } from './api'

export function ReadingLists() {
  const { data: readings = [] } = useReadings()
  const { data: summary } = useSummary()
  const extra = readings.filter((reading) => reading.extra)
  const book = readings.filter((reading) => !reading.extra)
  if (readings.length === 0) return null
  return (
    <div className="mb-8 border-t">
      <ReadingList title="書裡的短文" readings={book} />
      <ReadingList title="延伸短文" readings={extra} learnedThroughPage={summary?.learnedThroughPage} />
    </div>
  )
}

type ReadingListProps = { title: string; readings: ReadingTitle[]; learnedThroughPage?: number }

function ReadingList({ title, readings, learnedThroughPage = Infinity }: ReadingListProps) {
  if (readings.length === 0) return null
  const finishedCount = readings.filter((reading) => reading.finished).length
  return (
    <details className="group border-b">
      <summary className="flex min-h-14 cursor-pointer list-none flex-wrap items-center gap-x-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <h2 className="min-w-[5em] flex-1 group-open:font-bold">{title}</h2>
        <span className="text-muted-foreground">
          讀過 {finishedCount} / {readings.length} 篇
        </span>
        <ChevronDown aria-hidden className="size-5 shrink-0 group-open:rotate-180" />
      </summary>
      <ul className="mb-4 ml-4 border-t">
        {readings.map(({ id, title, translation, page, finished }) => (
          <li key={id} className="border-b last:border-b-0">
            <Link
              to={`/readings/${id}`}
              className="block py-4 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <span lang="en" className="block text-lg font-bold">
                {title}
              </span>
              {translation}
              {finished && <span className="block text-muted-foreground">讀過了</span>}
              {!finished && page > learnedThroughPage && (
                <span className="block text-muted-foreground">有些單字還沒學，學完第 {page} 頁再讀比較輕鬆</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  )
}
