import { StackedBar } from '@/components/stacked-bar'
import { hasFinishedBook, type Summary } from '@/lib/summary'

export function BookBar({ summary, grows }: { summary: Summary; grows?: boolean }) {
  const { learnedCount, wordCount, learnedToday = 0, firmToday = 0 } = summary
  const isTaught = hasFinishedBook(summary)
  const firmCount = Math.min(summary.firmCount, learnedCount)
  const reviewing = learnedCount - firmCount
  return (
    <StackedBar
      label={isTaught ? '記牢的單字' : '全書進度'}
      max={wordCount}
      value={isTaught ? firmCount : learnedCount}
      grows={grows}
      portions={[
        { name: '記牢', count: firmCount, today: Math.min(firmToday, firmCount) },
        { name: '還在複習', count: reviewing, today: Math.min(learnedToday, reviewing) },
        ...(isTaught ? [] : [{ name: '還沒學', count: wordCount - learnedCount }]),
      ]}
    />
  )
}
