import { cn } from '@/lib/utils'

const mostBars = 36
const fewestBars = 3
const barStep = 5
const barWidth = 3
const height = 24
const barHeights = [8, 14, 20, 12, 24, 16, 10, 18, 22, 12, 6, 16]

type LengthWaveProps = { length: number; longest: number; className?: string }

export function LengthWave({ length, longest, className }: LengthWaveProps) {
  const bars = Math.max(fewestBars, Math.round((length / longest) * mostBars))
  return (
    <svg aria-hidden data-bars={bars} viewBox={`0 0 ${mostBars * barStep} ${height}`} className={cn('w-full max-w-45', className)} fill="currentColor">
      {Array.from({ length: bars }, (_, index) => {
        const barHeight = barHeights[index % barHeights.length]
        return <rect key={index} x={index * barStep} y={(height - barHeight) / 2} width={barWidth} height={barHeight} rx={barWidth / 2} />
      })}
    </svg>
  )
}
