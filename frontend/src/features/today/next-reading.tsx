import { useEffect, useRef, useState } from 'react'
import { RefreshCw, X } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { useReadings } from '@/features/book/api'
import { forgetStarted, startedReading } from '@/features/book/reading-place'
import { AwaitedEpisode } from '@/features/book/awaited-episode'
import { afterPassing, episodeOf, isEpisode, keepPassedStories, missedPassage, nextStory, passedStories, suggestedStories } from '@/features/book/stories'
import { isAnswering } from '@/features/learned/kept-questions'
import { forget, keep, kept } from '@/lib/kept-today'
import { useOutbox } from '@/lib/outbox'
import { inRound, type Summary } from '@/lib/summary'
import { useIsEpisodeOffered } from './practice-offers'
import { PassageLink, StoryLink } from './story-link'
import { TodayPractices } from './today-practices'

const suggestedKey = 'suggested-story'
const passedEpisodeKey = 'passed-episode'
const passedPassageKey = 'passed-passage'

function useReadingsAfterSaving() {
  const queryClient = useQueryClient()
  const { waiting } = useOutbox()
  const hasWaited = useRef(waiting > 0)
  useEffect(() => {
    if (waiting > 0) hasWaited.current = true
    else if (hasWaited.current) {
      hasWaited.current = false
      void queryClient.invalidateQueries({ queryKey: ['readings'], exact: true })
    }
  }, [queryClient, waiting])
  return useReadings()
}

export function NextReading({ summary }: { summary: Summary }) {
  const isRoundOver = inRound(summary) === 0 || summary.roundFinished
  return isRoundOver ? <ReadingAfterRound summary={summary} /> : <ReadingChoice summary={summary} isRoundOver={false} isEpisodeOffered={false} />
}

function ReadingAfterRound({ summary }: { summary: Summary }) {
  return <ReadingChoice summary={summary} isRoundOver isEpisodeOffered={useIsEpisodeOffered(summary)} />
}

function ReadingChoice({ summary, isRoundOver, isEpisodeOffered }: { summary: Summary; isRoundOver: boolean; isEpisodeOffered: boolean }) {
  const { data: readings } = useReadingsAfterSaving()
  const [passed, setPassed] = useState(passedStories)
  const offered = (readings ?? []).filter(({ id }) => !isAnswering(id))
  const stories = suggestedStories(offered, summary).filter((story) => !isEpisode(story) || !(isEpisodeOffered || story.id === kept<number>(passedEpisodeKey)))
  const [startedId, setStartedId] = useState(startedReading)
  const started = offered.find(({ id, finished }) => id === startedId && !finished)
  const upcoming = nextStory(stories, passed)
  const suggested = upcoming && isEpisode(upcoming) ? upcoming : (stories.find(({ id }) => id === kept<number>(suggestedKey)) ?? upcoming)
  const next = started ?? suggested
  const due = missedPassage(offered, summary.date)
  const [passedPassage, setPassedPassage] = useState(() => kept<number>(passedPassageKey))
  const isEpisodeNext = next !== undefined && isEpisode(next)
  const redo = isRoundOver || started || isEpisodeNext || due?.id === passedPassage ? undefined : due
  const keptId = suggested && !isEpisode(suggested) ? suggested.id : undefined
  useEffect(() => {
    if (keptId !== undefined) keep(suggestedKey, keptId)
  }, [keptId])
  const practices = <TodayPractices date={summary.date} />
  const awaited = !isRoundOver && <AwaitedEpisode readings={readings ?? []} learnedThroughPage={summary.learnedThroughPage} className="mt-2" />
  if (redo) {
    return (
      <div className="space-y-10">
        {practices}
        <section>
          <h2 className="text-xl font-bold">之前錯的，再做一次</h2>
          <PassageLink passage={redo} />
          <div className="mt-2 flex flex-wrap items-center gap-x-4">
            <Button
              variant="ghost"
              className="-ml-3 h-11 text-base text-muted-foreground"
              onClick={() => {
                keep(passedPassageKey, redo.id)
                setPassedPassage(redo.id)
              }}
            >
              <X aria-hidden className="size-5" />
              今天先不做
            </Button>
          </div>
          {awaited}
        </section>
      </div>
    )
  }
  if (!next || (isEpisodeOffered && !started)) {
    return (
      <div className="space-y-2">
        {practices}
        {awaited}
      </div>
    )
  }
  function pass() {
    forgetStarted(next.id)
    setStartedId(null)
    forget(suggestedKey)
    if (isEpisode(next)) {
      keep(passedEpisodeKey, next.id)
      setPassed([...passed])
      return
    }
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
            <Button variant="ghost" className="-ml-3 h-11 text-base text-muted-foreground" onClick={pass}>
              {started ? <X aria-hidden className="size-5" /> : <RefreshCw aria-hidden className="size-4.5" />}
              {started ? '先不讀這篇' : '換一篇'}
            </Button>
          )}
        </div>
        {awaited}
      </section>
    </div>
  )
}
