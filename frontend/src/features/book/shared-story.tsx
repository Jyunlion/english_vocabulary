import { BookOpen } from 'lucide-react'
import { RowLink } from '@/components/row-link'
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
    <div className={cn('mb-4 border-t', className)}>
      <RowLink
        to={`/readings/${story.id}`}
        state={origin}
        Icon={BookOpen}
        note={
          <>
            {label} {headwords.length} 個：<span lang="en">{headwords.slice(0, mostListed).join(', ')}</span>
            {headwords.length > mostListed && '…'}
          </>
        }
      >
        <span lang="en" className="font-bold">
          {story.title}
        </span>
      </RowLink>
    </div>
  )
}
