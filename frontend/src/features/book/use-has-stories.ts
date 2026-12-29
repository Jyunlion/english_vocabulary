import { keptSummary, useSummary } from '@/lib/summary'
import { useReadings } from './api'

export function useHasStories() {
  const { data: readings = [] } = useReadings()
  const { data: summary = keptSummary() } = useSummary()
  return readings.length > 0 || (summary?.wordCount ?? 0) > 0
}
