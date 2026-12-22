import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { QueryState } from '@/components/query-state'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { Guide } from './api'

export function GuidePage() {
  const { guideId } = useParams()
  const guide = useQuery({ queryKey: ['guides', guideId], queryFn: () => api<Guide>(`/guides/${guideId}`) })
  return (
    <>
      <Link to="/book" className="mb-4 -ml-1 inline-flex h-11 items-center gap-1 hover:underline">
        <ChevronLeft className="size-5" />
        全書
      </Link>
      <QueryState query={guide}>
        {({ id, title, summary, pages }) => (
          <article>
            <h1 className="text-3xl font-bold">{title}</h1>
            {summary.length > 0 && (
              <section className="mt-6 bg-field px-5 py-6 sm:px-8">
                <h2 className="text-xl font-bold">重點</h2>
                <ul className="mt-3 space-y-3 text-lg leading-relaxed">
                  {summary.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </section>
            )}
            <section className="mt-10">
              <h2 className="text-xl font-bold">原書頁面</h2>
              <p className="mt-2 text-muted-foreground">字太小時，點一下頁面可以放大，再點一下縮回來。</p>
              {pages.map(({ number, width, height }) => (
                <PageImage
                  key={number}
                  source={`/api/guides/${id}/pages/${number}`}
                  label={`第 ${number} 頁，共 ${pages.length} 頁`}
                  width={width}
                  height={height}
                />
              ))}
            </section>
          </article>
        )}
      </QueryState>
    </>
  )
}

type PageImageProps = { source: string; label: string; width: number; height: number }

function PageImage({ source, label, width, height }: PageImageProps) {
  const [enlarged, setEnlarged] = useState(false)
  return (
    <div className="mt-6 overflow-x-auto border bg-white">
      <button
        type="button"
        aria-pressed={enlarged}
        aria-label={`${label}，${enlarged ? '縮回來' : '放大'}`}
        className={cn('block outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50', enlarged ? 'w-[200%]' : 'w-full')}
        onClick={() => setEnlarged(!enlarged)}
      >
        <img src={source} alt="" loading="lazy" width={width} height={height} className="h-auto w-full" />
      </button>
    </div>
  )
}
