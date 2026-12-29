import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { BarRow } from '@/components/bar-row'
import { cn } from '@/lib/utils'
import { isUseClue } from './missed-uses'
import { useSyncedUses } from './synced-uses'
import { allStandings, describeScore, usePaths } from './use-results'

const fewestShown = 1

export function UseStandings({ className }: { className?: string }) {
  useSyncedUses()
  const standings = allStandings(fewestShown)
  if (standings.length === 0) return null
  return (
    <div className={className}>
      <p className="mb-1 font-bold">第一次就答對</p>
      <ul className="border-t">
        {standings.map((standing) => {
          const { clue, name, right, total, before } = standing
          const row = (
            <>
              <span className="sr-only">{describeScore(standing)}</span>
              <span aria-hidden className="flex-1">
                <BarRow name={name} value={right} max={total} figure={`${right} / ${total}`} />
                {before && (
                  <span className="mt-1 block text-muted-foreground">
                    <BarRow name="之前" value={before.right} max={before.total} figure={`${before.right} / ${before.total}`} />
                  </span>
                )}
              </span>
              <ChevronRight aria-hidden className={cn('size-5 shrink-0', !isUseClue(clue) && 'invisible')} />
            </>
          )
          return (
            <li key={clue} className="border-b">
              {isUseClue(clue) ? (
                <Link to={usePaths[clue]} className="flex min-h-12 items-center gap-2 py-2 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
                  {row}
                </Link>
              ) : (
                <div className="flex min-h-12 items-center gap-2 py-2">{row}</div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
