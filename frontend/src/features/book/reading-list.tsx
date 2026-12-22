import { useQuery } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { Link } from 'react-router'
import { api } from '@/lib/api'
import type { ReadingTitle } from './api'

export function ReadingList() {
  const { data } = useQuery({
    queryKey: ['readings'],
    queryFn: () => api<{ readings: ReadingTitle[] }>('/readings'),
  })
  if (!data || data.readings.length === 0) return null
  return (
    <details className="group mb-8 border-y">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <h2 className="flex-1 group-open:font-bold">閱讀短文</h2>
        <span className="text-muted-foreground">{data.readings.length} 篇</span>
        <ChevronDown aria-hidden className="size-5 shrink-0 group-open:rotate-180" />
      </summary>
      <ul className="mb-4 ml-4 border-t">
        {data.readings.map(({ id, title, translation }) => (
          <li key={id} className="border-b last:border-b-0">
            <Link
              to={`/readings/${id}`}
              className="block py-4 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <span lang="en" className="block text-lg font-bold">
                {title}
              </span>
              {translation}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  )
}
