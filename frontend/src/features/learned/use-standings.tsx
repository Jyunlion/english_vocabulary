import { Link } from 'react-router'
import { isUseClue } from './missed-uses'
import { useSyncedUses } from './synced-uses'
import { allStandings, describeScore, usePaths } from './use-results'

const fewestShown = 3

export function UseStandings({ className }: { className?: string }) {
  useSyncedUses()
  const standings = allStandings(fewestShown)
  if (standings.length === 0) return null
  return (
    <div className={className}>
      <p>各種題目最近第一次就答對的：</p>
      <ul>
        {standings.map((standing) => (
          <li key={standing.clue} className="tabular-nums">
            {isUseClue(standing.clue) ? (
              <Link to={usePaths[standing.clue]} className="inline-flex min-h-11 items-center underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                {describeScore(standing)}
              </Link>
            ) : (
              <span className="inline-flex min-h-11 items-center">
                {describeScore(standing)}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
