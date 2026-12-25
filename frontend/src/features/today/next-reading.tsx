import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { useReadings } from '@/features/book/api'
import { forgetStarted, startedReading } from '@/features/book/reading-place'
import { AwaitedEpisode } from '@/features/book/awaited-episode'
import { afterPassing, episodeOf, isEpisode, keepPassedStories, nextStory, passedStories, suggestedStories } from '@/features/book/stories'
import { forget, keep, kept } from '@/lib/kept-today'
import { inRound, type Summary } from '@/lib/summary'
import { StoryLink } from './story-link'
import { TodayPractices } from './today-practices'

const suggestedKey = 'suggested-story'

export function NextReading({ summary }: { summary: Summary }) {
  const { data: readings } = useReadings()
  const [passed, setPassed] = useState(passedStories)
  const isEpisodeOffered = inRound(summary) === 0 || summary.roundFinished
  const stories = suggestedStories(readings ?? [], summary).filter((story) => !isEpisodeOffered || !isEpisode(story))
  const [startedId, setStartedId] = useState(startedReading)
  const started = readings?.find(({ id, finished }) => id === startedId && !finished)
  const upcoming = nextStory(stories, passed)
  const suggested = upcoming && isEpisode(upcoming) ? upcoming : (stories.find(({ id }) => id === kept<number>(suggestedKey)) ?? upcoming)
  const next = started ?? suggested
  const keptId = suggested && !isEpisode(suggested) ? suggested.id : undefined
  useEffect(() => {
    if (keptId !== undefined) keep(suggestedKey, keptId)
  }, [keptId])
  const pasteLink = (
    <Button asChild variant="ghost" className="-ml-4 h-11 text-base text-muted-foreground">
      <Link to="/articles/new">貼上自己找的英文文章</Link>
    </Button>
  )
  const practices = <TodayPractices date={summary.date} />
  if (!next) {
    return (
      <div className="space-y-2">
        {practices}
        <AwaitedEpisode readings={readings ?? []} learnedThroughPage={summary.learnedThroughPage} />
        {pasteLink}
      </div>
    )
  }
  function pass() {
    forgetStarted(next.id)
    forget(suggestedKey)
    setStartedId(null)
    const later = afterPassing(stories, passed, next.id)
    keepPassedStories(later)
    setPassed(later)
  }
  return (
    <div className="space-y-10">
      {practices}
      <section>
        <h2 className="text-xl font-bold">{started ? '上次還沒讀完的' : isEpisode(next) ? `連載小說，第 ${episodeOf(next)} 集` : '用學過的單字讀一篇短文'}</h2>
        <StoryLink story={next} resumes={started !== undefined} />
        <div className="mt-2 flex flex-wrap items-center gap-x-4">
          {(started || stories.length > 1) && (
            <Button variant="ghost" className="-ml-4 h-11 text-base text-muted-foreground" onClick={pass}>
              {started ? '先不讀這篇' : '換一篇'}
            </Button>
          )}
          {pasteLink}
        </div>
        <AwaitedEpisode readings={readings ?? []} learnedThroughPage={summary.learnedThroughPage} className="mt-2" />
      </section>
    </div>
  )
}
