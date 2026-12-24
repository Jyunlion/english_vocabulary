import { Link } from 'react-router'
import { useReadings } from './api'

export function OtherStories({ ids }: { ids: number[] }) {
  const { data: readings = [] } = useReadings(ids.length > 0)
  const stories = readings.filter(({ id }) => ids.includes(id))
  if (stories.length === 0) return null
  return (
    <li>
      <details>
        <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center text-muted-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          還有 {stories.length} 篇短文用到這個單字
        </summary>
        <ul>
          {stories.map(({ id, title, translation, finished }) => (
            <li key={id}>
              <Link to={`/readings/${id}`} className="block py-2 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50">
                <span lang="en" className="mr-2 font-bold">
                  {title}
                </span>
                {translation}
                {finished && <span className="ml-2 text-muted-foreground">讀過了</span>}
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </li>
  )
}
