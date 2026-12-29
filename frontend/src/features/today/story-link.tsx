import { useId, type ReactNode } from 'react'
import { BookOpenText } from 'lucide-react'
import { Link } from 'react-router'
import { WholePieces } from '@/components/whole-pieces'
import { Button } from '@/components/ui/button'
import { fromToday, useReadings, type ReadingTitle } from '@/features/book/api'
import { startedReading } from '@/features/book/reading-place'
import { detailsOf } from '@/features/book/reading-record'
import { episodeOf, exercisesIn, forgottenIn, isEpisode, serialTitle, type MissedPassage } from '@/features/book/stories'
import { isAnswering } from '@/features/learned/kept-questions'

type InvitationProps = { kind: string; title: string; to: string; state: unknown; action: string; other?: ReactNode; children: ReactNode }

function Invitation({ kind, title, to, state, action, other, children }: InvitationProps) {
  const id = useId()
  return (
    <section className="relative -mx-2 px-2 hover:bg-muted">
      <p className="mb-1 flex items-center gap-2 text-muted-foreground">
        <BookOpenText aria-hidden className="size-5 shrink-0" />
        {kind}
      </p>
      <h2 id={`${id}-title`} lang="en" className="text-2xl lg:text-3xl leading-tight font-bold text-balance">
        {title}
      </h2>
      <div id={`${id}-about`} className="mt-1.5">
        {children}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        <Button asChild variant="outline" className="h-12 border-foreground px-6 dark:border-foreground text-base after:absolute after:inset-0">
          <Link id={`${id}-action`} to={to} state={state} aria-labelledby={`${id}-title ${id}-action`} aria-describedby={`${id}-about`}>
            {action}
          </Link>
        </Button>
        {other && <div className="relative">{other}</div>}
      </div>
    </section>
  )
}

export function StoryLink({ story, resumes, other }: { story: ReadingTitle; resumes: boolean; other?: ReactNode }) {
  const details = detailsOf(story, exercisesIn(story))
  return (
    <Invitation
      kind={isEpisode(story) ? serialTitle : '短文'}
      title={story.title}
      to={`/readings/${story.id}`}
      state={{ ...fromToday, resumes }}
      action={resumes ? '接著讀' : isEpisode(story) ? `讀第 ${episodeOf(story)} 集` : '讀這篇'}
      other={other}
    >
      {story.translation}
      {story.opening && <span className="block">{story.opening}</span>}
      {forgottenIn(story) > 0 && <span className="block">裡面有你這兩週忘過的 {forgottenIn(story)} 個單字</span>}
      {details && <span className="block text-muted-foreground"><WholePieces>{details}</WholePieces></span>}
    </Invitation>
  )
}

export function PassageLink({ passage: { id, title, kind, missed, unit, path }, other }: { passage: MissedPassage; other?: ReactNode }) {
  return (
    <Invitation kind="短文" title={title} to={`/readings/${id}/${path}`} state={fromToday} action="再做一次" other={other}>
      {kind}上次錯了 {missed} {unit}
    </Invitation>
  )
}

export function UnfinishedStory() {
  const { data: readings } = useReadings()
  const story = readings?.find(({ id, finished }) => id === startedReading() && !finished && !isAnswering(id))
  return story ? <StoryLink story={story} resumes /> : null
}
