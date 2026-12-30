import type { ReactNode } from 'react'
import { EmptyState } from '@/components/empty-state'
import { StateField } from '@/components/state-field'
import { useReadings } from './api'
import { useStoryToRead } from './use-story-to-read'

export function EmptyToStory({ except, children }: { except?: number; children: ReactNode }) {
  const readings = useReadings()
  const { story, isStarted, isPending } = useStoryToRead(readings.data?.filter(({ id }) => id !== except) ?? [])
  if (readings.isPending || isPending) return <StateField title={children}><div className="h-14" /></StateField>
  if (!story) return <EmptyState to="/book" action="到全書看看">{children}</EmptyState>
  return (
    <EmptyState to={`/readings/${story.id}`} state={{ resumes: isStarted }} action={isStarted ? '接著讀短文' : '讀一篇短文'}>
      {children}
    </EmptyState>
  )
}
