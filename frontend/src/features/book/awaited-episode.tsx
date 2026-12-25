import type { ReadingTitle } from './api'
import { awaitedEpisode, episodeOf } from './stories'

export function AwaitedEpisode({ readings, learnedThroughPage, className }: { readings: ReadingTitle[]; learnedThroughPage: number; className?: string }) {
  const episode = awaitedEpisode(readings, learnedThroughPage)
  if (!episode) return null
  return (
    <p className={className}>
      連載小說第 {episodeOf(episode)} 集：{episode.wordsLeft ? `再學會 ${episode.wordsLeft} 個單字就能讀。` : `學到書本第 ${episode.page} 頁就能讀。`}
    </p>
  )
}
