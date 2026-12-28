import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { fromToday, useReadings, type ReadingTitle } from '@/features/book/api'
import { startedReading } from '@/features/book/reading-place'
import { detailsOf } from '@/features/book/reading-record'
import { exercisesIn, forgottenIn, type MissedPassage } from '@/features/book/stories'
import { isAnswering } from '@/features/learned/kept-questions'

const rowClass = 'mt-3 flex min-h-11 items-center gap-3 border-y py-4 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50'

export function StoryLink({ story, resumes }: { story: ReadingTitle; resumes: boolean }) {
  const details = detailsOf(story, exercisesIn(story))
  return (
    <Link
      to={`/readings/${story.id}`}
      state={{ ...fromToday, resumes }}
      className={rowClass}
    >
      <span className="flex-1">
        <span lang="en" className="block text-lg font-bold">
          {story.title}
        </span>
        {story.translation}
        {story.opening && <span className="block">{story.opening}</span>}
        {forgottenIn(story) > 0 && <span className="block">裡面有你這兩週忘過的 {forgottenIn(story)} 個單字</span>}
        {details && <span className="block text-muted-foreground">{details}</span>}
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0" />
    </Link>
  )
}

export function PassageLink({ passage: { id, title, kind, missed, unit, path } }: { passage: MissedPassage }) {
  return (
    <Link to={`/readings/${id}/${path}`} state={fromToday} className={rowClass}>
      <span className="flex-1">
        <span lang="en" className="block text-lg font-bold">
          {title}
        </span>
        {kind}上次錯了 {missed} {unit}
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0" />
    </Link>
  )
}

export function UnfinishedStory() {
  const { data: readings } = useReadings()
  const story = readings?.find(({ id, finished }) => id === startedReading() && !finished && !isAnswering(id))
  if (!story) return null
  return (
    <section>
      <h2 className="text-xl font-bold">上次還沒讀完的</h2>
      <StoryLink story={story} resumes />
    </section>
  )
}
