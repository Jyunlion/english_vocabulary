import { useQuery } from '@tanstack/react-query'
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
    <section className="mb-10">
      <h2 className="text-xl font-bold">閱讀短文</h2>
      <ul className="mt-3 border-t">
        {data.readings.map(({ id, title, translation }) => (
          <li key={id} className="border-b">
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
    </section>
  )
}
