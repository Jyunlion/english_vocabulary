import { keptSummary, useSummary } from '@/lib/summary'
import { useDeletedReadings, useReadings } from './api'

export function useHasStories() {
  const { data: readings = [] } = useReadings()
  const deleted = useDeletedReadings()
  const { data: summary = keptSummary() } = useSummary()
  return readings.length + deleted.length > 0 || (summary?.wordCount ?? 0) > 0
}
