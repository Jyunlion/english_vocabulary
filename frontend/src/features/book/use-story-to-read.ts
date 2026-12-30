import { isAnswering } from '@/features/learned/kept-questions'
import { useSummary } from '@/lib/summary'
import type { ReadingTitle } from './api'
import { startedReading } from './reading-place'
import { storyToRead } from './stories'

export function useStoryToRead(readings: ReadingTitle[]) {
  const { data: summary, isPending } = useSummary()
  const offered = readings.filter(({ id }) => !isAnswering(id))
  const started = offered.find(({ id, finished }) => id === startedReading() && !finished)
  return { story: started ?? (summary && storyToRead(offered, summary)), isStarted: started !== undefined, isPending }
}
