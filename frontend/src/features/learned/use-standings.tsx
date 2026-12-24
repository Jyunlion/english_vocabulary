import { Link } from 'react-router'
import { isUseClue } from './missed-uses'
import { useSyncedUses } from './synced-uses'
import { allStandings, usePaths } from './use-results'

const fewestShown = 3

export function UseStandings({ className }: { className?: string }) {
  useSyncedUses()
  const standings = allStandings(fewestShown)
  if (standings.length === 0) return null
  return (
    <div className={className}>
      <p>各種題目最近第一次就答對的：</p>
      <ul>
        {standings.map(({ clue, name, right, total }) => (
          <li key={clue} className="tabular-nums">
            {isUseClue(clue) ? (
              <Link to={usePaths[clue]} className="inline-flex min-h-11 items-center underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                {name}：{total} 題對 {right} 題
              </Link>
            ) : (
              <span className="inline-flex min-h-11 items-center">
                {name}：{total} 題對 {right} 題
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
