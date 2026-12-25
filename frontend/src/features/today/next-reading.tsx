import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { fromToday, useReadings } from '@/features/book/api'
import { forgetStarted, startedReading } from '@/features/book/reading-place'
import { afterPassing, forgottenIn, keepPassedStories, nextStory, passedStories, suggestedStories } from '@/features/book/stories'
import { type Summary } from '@/lib/summary'
import { TodayPractices } from './today-practices'

export function NextReading({ summary }: { summary: Summary }) {
  const { data: readings } = useReadings()
  const [passed, setPassed] = useState(passedStories)
  const stories = suggestedStories(readings ?? [], summary)
  const [startedId, setStartedId] = useState(startedReading)
  const started = readings?.find(({ id, finished }) => id === startedId && !finished)
  const next = started ?? nextStory(stories, passed)
  const pasteLink = (
    <Button asChild variant="ghost" className="-ml-4 h-11 text-base text-muted-foreground">
      <Link to="/articles/new">貼上自己找的英文文章</Link>
    </Button>
  )
  const practices = <TodayPractices date={summary.date} />
  if (!next) {
    return (
      <div className="space-y-2">
        {practices}
        {pasteLink}
      </div>
    )
  }
  function pass() {
    forgetStarted(next.id)
    setStartedId(null)
    const later = afterPassing(stories, passed, next.id)
    keepPassedStories(later)
    setPassed(later)
  }
  return (
    <div className="space-y-10">
      {practices}
      <section>
        <h2 className="text-xl font-bold">{started ? '上次還沒讀完的' : '用學過的單字讀一篇短文'}</h2>
        <Link
          to={`/readings/${next.id}`}
          state={{ ...fromToday, resumes: started !== undefined }}
          className="mt-3 flex min-h-11 items-center gap-3 border-y py-4 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <span className="flex-1">
            <span lang="en" className="block text-lg font-bold">
              {next.title}
            </span>
            {next.translation}
            {forgottenIn(next) > 0 && <span className="block">裡面有你這兩週忘過的 {forgottenIn(next)} 個單字</span>}
            {(next.gapCount ?? 0) > 0 && <span className="block text-muted-foreground">有段落填空 {next.gapCount} 格</span>}
          </span>
          <ChevronRight aria-hidden className="size-5 shrink-0" />
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-x-4">
          {(started || stories.length > 1) && (
            <Button variant="ghost" className="-ml-4 h-11 text-base text-muted-foreground" onClick={pass}>
              {started ? '先不讀這篇' : '換一篇'}
            </Button>
          )}
          {pasteLink}
        </div>
      </section>
    </div>
  )
}
