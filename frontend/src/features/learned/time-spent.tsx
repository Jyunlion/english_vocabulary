import { BarRow } from '@/components/bar-row'

const examSecondsPerQuestion = 45

function inWords(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  return [minutes > 0 && `${minutes} 分`, (seconds % 60 > 0 || minutes === 0) && `${seconds % 60} 秒`].filter(Boolean).join(' ')
}

export function TimeSpent({ seconds = 0, count, unit, isForPleasure = false }: { seconds?: number; count: number; unit: string; isForPleasure?: boolean }) {
  if (seconds < count) return null
  const each = Math.round(seconds / count)
  if (isForPleasure) return <p className="mt-4 text-muted-foreground">共 {inWords(seconds)}</p>
  const longest = Math.max(each, examSecondsPerQuestion)
  return (
    <div className="mt-5 space-y-1">
      <BarRow name={`平均一${unit}`} value={each} max={longest} figure={inWords(each)} />
      <BarRow name="多益閱讀" value={examSecondsPerQuestion} max={longest} figure={inWords(examSecondsPerQuestion)} />
    </div>
  )
}
