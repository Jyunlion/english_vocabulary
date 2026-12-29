import { useEffect, useRef, useState, type ReactNode } from 'react'
import { RefreshCw, X, type LucideIcon } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { useReadings } from '@/features/book/api'
import { forgetStarted, startedReading } from '@/features/book/reading-place'
import { AwaitedEpisode } from '@/features/book/awaited-episode'
import { afterPassing, isEpisode, keepPassedStories, missedPassage, nextStory, passedStories, suggestedKey, suggestedStories } from '@/features/book/stories'
import { isAnswering } from '@/features/learned/kept-questions'
import { forget, keep, kept } from '@/lib/kept-today'
import { useOutbox } from '@/lib/outbox'
import { inRound, type Summary } from '@/lib/summary'
import { useIsEpisodeOffered } from './practice-offers'
import { PassageLink, StoryLink } from './story-link'
import { TodayPractices } from './today-practices'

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
  const started = offered.find((story) => story.id === startedId && !story.finished && !(isEpisodeOffered && isEpisode(story)))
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
  const awaited = !isRoundOver && <AwaitedEpisode readings={readings ?? []} learnedThroughPage={summary.learnedThroughPage} className="mt-3 text-muted-foreground" />
  if (redo) {
    return (
      <>
        {practices}
        <div>
          <PassageLink
            passage={redo}
            other={
              <PassButton
                Icon={X}
                onClick={() => {
                  keep(passedPassageKey, redo.id)
                  setPassedPassage(redo.id)
                }}
              >
                今天先不做
              </PassButton>
            }
          />
          {awaited}
        </div>
      </>
    )
  }
  if (!next || (isEpisodeOffered && !started)) {
    return (
      <>
        {practices}
        {awaited}
      </>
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
    <>
      {practices}
      <div>
        <StoryLink
          story={next}
          resumes={started !== undefined}
          other={
            (started || stories.length > 1) && (
              <PassButton Icon={started ? X : RefreshCw} onClick={pass}>
                {started ? '先不讀這篇' : '換一篇'}
              </PassButton>
            )
          }
        />
        {awaited}
      </div>
    </>
  )
}

function PassButton({ Icon, onClick, children }: { Icon: LucideIcon; onClick: () => void; children: ReactNode }) {
  return (
    <Button variant="ghost" className="-mx-3 h-12 text-base text-muted-foreground" onClick={onClick}>
      <Icon aria-hidden className="size-4.5" />
      {children}
    </Button>
  )
}
