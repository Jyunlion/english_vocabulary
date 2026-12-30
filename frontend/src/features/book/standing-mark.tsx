import { DoneMark } from '@/components/done-mark'
import type { StudiedWord } from './api'
import { standingLabel } from './standing'

export function StandingMark({ word }: { word: StudiedWord }) {
  const label = standingLabel(word)
  if (word.status !== 'firm') return <span>{label}</span>
  return (
    <>
      <span className="sr-only">{label}</span>
      <span aria-hidden className="revealed hidden text-muted-foreground group-open:inline [@media(hover:hover)]:inline">
        {label}
      </span>
      <DoneMark />
    </>
  )
}
