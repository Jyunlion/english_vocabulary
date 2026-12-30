import type { LucideIcon } from 'lucide-react'
import { DoneMark } from '@/components/done-mark'
import { PartlyMark } from '@/components/partly-mark'
import { RowLink } from '@/components/row-link'

export type Progress = { total: number; unit: string; left: number; isDone: boolean; right?: number }

type ExerciseRowProps = { to: string; state?: unknown; Icon: LucideIcon; name: string; progress: Progress }

export function ExerciseRow({ to, state, Icon, name, progress }: ExerciseRowProps) {
  return (
    <RowLink to={to} state={state} Icon={Icon} figure={progress.total > 0 && <Standing {...progress} />}>
      {name}
    </RowLink>
  )
}

function Standing({ total, unit, left, isDone, right }: Progress) {
  if (isDone) {
    return (
      <span className="flex items-center gap-2">
        <span className="sr-only">做完了，{right === undefined ? `${total} ${unit}` : `${total} ${unit}對 ${right} ${unit}`}</span>
        <span aria-hidden>{right === undefined ? `${total} ${unit}` : <><b className="text-foreground">{right}</b> / {total}</>}</span>
        <DoneMark />
      </span>
    )
  }
  if (left === total) return `${total} ${unit}`
  return (
    <span className="flex items-center gap-2">
      {left > 0 ? `還剩 ${left} ${unit}` : '還沒對答案'}
      <PartlyMark />
    </span>
  )
}
