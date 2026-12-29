import { BookMarked, Lock } from 'lucide-react'
import { IconLine } from '@/components/icon-line'
import type { ReadingTitle } from './api'
import { awaitedEpisode, episodeOf } from './stories'

export function AwaitedEpisode({ readings, learnedThroughPage, newPerDay = 0, className }: { readings: ReadingTitle[]; learnedThroughPage: number; newPerDay?: number; className?: string }) {
  const episode = awaitedEpisode(readings, learnedThroughPage)
  if (!episode) return null
  if (episode.wordsLeft && episode.wordsLeft <= newPerDay) {
    return (
      <IconLine Icon={BookMarked} className={className}>
        明天學完新單字，就能讀連載小說第 {episodeOf(episode)} 集
      </IconLine>
    )
  }
  return (
    <IconLine Icon={Lock} className={className}>
      連載小說第 {episodeOf(episode)} 集：{episode.wordsLeft ? `再學 ${episode.wordsLeft} 個單字就能讀` : `學到書本第 ${episode.page} 頁就能讀`}
    </IconLine>
  )
}
