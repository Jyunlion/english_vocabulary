import { Repeat } from 'lucide-react'

type QuestionsLeftProps = { left: number; askedAgain: number; total: number }

export function QuestionsLeft({ left, askedAgain, total }: QuestionsLeftProps) {
  return (
    <span className="relative block">
      <span className="sr-only">{spokenLeft(left, askedAgain)}</span>
      <span aria-hidden>
        還剩{' '}
        <span className="inline-block text-right" style={{ minWidth: `${String(total).length}ch` }}>
          {left}
        </span>{' '}
        個
      </span>
      {askedAgain > 0 && (
        <span aria-hidden className="absolute inset-x-0 top-full flex items-center justify-center gap-1 text-sm leading-none font-bold">
          <Repeat className="size-3.5" strokeWidth={2.5} />
          {askedAgain}
        </span>
      )}
    </span>
  )
}

function spokenLeft(left: number, askedAgain: number) {
  if (askedAgain === 0) return `還剩 ${left} 個`
  return askedAgain === left ? `再問 ${left} 個` : `還剩 ${left} 個，含再問 ${askedAgain} 個`
}
