import { Link } from 'react-router'
import { WholePieces } from '@/components/whole-pieces'
import { Button } from '@/components/ui/button'
import type { ReadingTitle } from './api'
import { detailsOf } from './reading-record'
import { episodeOf, exercisesIn, isEpisode } from './stories'
import { useStoryToRead } from './use-story-to-read'

export function StoryToRead({ readings }: { readings: ReadingTitle[] }) {
  const { story, isStarted, isPending } = useStoryToRead(readings)
  if (isPending || !story) return null
  const details = detailsOf(story, exercisesIn(story))
  return (
    <section aria-label="接下來讀" className="mb-6 bg-field px-5 py-5">
      <p lang="en" className="text-3xl leading-tight font-bold text-balance wrap-anywhere">
        {story.title}
      </p>
      <p className="mt-2">{story.translation}</p>
      {story.opening && <p className="line-clamp-2 text-muted-foreground">{story.opening}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button asChild className="h-12 px-7 text-lg">
          <Link to={`/readings/${story.id}`} state={{ resumes: isStarted }}>
            {isStarted ? '接著讀' : isEpisode(story) ? `讀第 ${episodeOf(story)} 集` : '讀這篇'}
          </Link>
        </Button>
        {details && <p className="flex-[1_1_8rem] text-sm text-muted-foreground"><WholePieces>{details}</WholePieces></p>}
      </div>
    </section>
  )
}
