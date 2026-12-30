import { Clock } from 'lucide-react'
import { DoneMark } from '@/components/done-mark'
import { KnownMark } from '@/components/known-mark'
import { PartlyMark } from '@/components/partly-mark'
import type { StudiedWord } from './api'
import { standingLabel, standingShape } from './standing'

const marks = { done: <DoneMark />, known: <KnownMark />, partly: <PartlyMark />, last: <Clock aria-hidden className="size-5 shrink-0" />, none: null }

export function StandingMark({ word, isNamed = false }: { word: StudiedWord; isNamed?: boolean }) {
  const label = standingLabel(word)
  const shape = standingShape(word)
  return (
    <>
      <span className={isNamed ? undefined : 'sr-only'}>{label}</span>
      {!isNamed && shape !== 'none' && (
        <span aria-hidden className="revealed hidden text-muted-foreground group-open:inline [@media(hover:hover)]:inline">
          {label}
        </span>
      )}
      {marks[shape]}
    </>
  )
}
