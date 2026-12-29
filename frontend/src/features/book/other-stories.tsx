import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { FoldSummary } from '@/components/fold-summary'
import { useReadings } from './api'

export function OtherStories({ ids }: { ids: number[] }) {
  const { data: readings = [] } = useReadings(ids.length > 0)
  const stories = readings.filter(({ id }) => ids.includes(id))
  if (stories.length === 0) return null
  return (
    <li>
      <details>
        <FoldSummary>
          還有 {stories.length} 篇短文用到這個單字
        </FoldSummary>
        <ul>
          {stories.map(({ id, title, translation, finished }) => (
            <li key={id}>
              <Link to={`/readings/${id}`} className="flex items-center gap-3 py-2 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50">
                <span className="min-w-0 flex-1">
                  <span lang="en" className="mr-2 font-bold">
                    {title}
                  </span>
                  {translation}
                  {finished && <span className="ml-2 text-muted-foreground">讀過了</span>}
                </span>
                <ChevronRight aria-hidden className="size-5 shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </li>
  )
}
