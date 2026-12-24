import { Link } from 'react-router'
import { keptSummary, useSummary } from '@/lib/summary'
import { cn } from '@/lib/utils'
import { useReadings, type ReadingOrigin, type StudiedWord } from './api'
import { storySharedBy } from './stories'

const mostListed = 4

type SharedStoryProps = { words: StudiedWord[]; label: string; origin: ReadingOrigin; className?: string }

export function SharedStory({ words, label, origin, className }: SharedStoryProps) {
  const { data: readings = [] } = useReadings()
  const { data: summary = keptSummary() } = useSummary()
  const shared = storySharedBy(words, readings, summary?.learnedThroughPage ?? 0)
  if (!shared) return null
  const { story, headwords } = shared
  return (
    <p className={cn('mb-4', className)}>
      {label} <span lang="en">{headwords.slice(0, mostListed).join(', ')}</span>
      {headwords.length > mostListed && ` 等 ${headwords.length} 個單字`}：
      <Link to={`/readings/${story.id}`} state={origin} className="inline-flex min-h-11 items-center font-bold underline underline-offset-4">
        <span lang="en">{story.title}</span>
      </Link>
    </p>
  )
}
