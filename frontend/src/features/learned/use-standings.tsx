import { useSyncedUses } from './synced-uses'
import { standingsByUse } from './use-results'

const fewestShown = 3

export function UseStandings({ className }: { className?: string }) {
  useSyncedUses()
  const standings = standingsByUse(fewestShown)
  if (standings.length === 0) return null
  return (
    <div className={className}>
      <p>各種題目最近第一次就答對的：</p>
      <ul>
        {standings.map(({ clue, name, right, total }) => (
          <li key={clue} className="tabular-nums">
            {name}：{total} 題對 {right} 題
          </li>
        ))}
      </ul>
    </div>
  )
}
