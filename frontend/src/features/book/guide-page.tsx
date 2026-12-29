import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ZoomIn, ZoomOut } from 'lucide-react'
import { useParams } from 'react-router'
import { BackLink } from '@/components/back-link'
import { QueryState } from '@/components/query-state'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { Guide } from './api'

export function GuidePage() {
  const { guideId } = useParams()
  const guide = useQuery({ queryKey: ['guides', guideId], queryFn: () => api<Guide>(`/guides/${guideId}`) })
  return (
    <>
      <BackLink to="/book" label="全書" />
      <QueryState query={guide}>
        {({ id, title, summary, pages }) => (
          <article>
            <h1 className="text-3xl leading-tight font-bold text-balance">{title}</h1>
            {summary.length > 0 && (
              <section className="-mx-5 mt-5 bg-field px-5 py-5 sm:mx-0 sm:px-8">
                <h2 className="text-xl font-bold">重點</h2>
                <ul className="mt-2 list-disc space-y-2 pl-5 text-lg leading-normal marker:text-muted-foreground">
                  {summary.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </section>
            )}
            <section className="mt-10">
              <h2 className="text-xl font-bold">原書頁面</h2>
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
    <div className="relative mt-6">
      <div className="overflow-x-auto border bg-white">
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
      <span aria-hidden className="pointer-events-none absolute top-2 right-2 grid size-9 place-items-center rounded-full bg-foreground text-background">
        {enlarged ? <ZoomOut className="size-5" /> : <ZoomIn className="size-5" />}
      </span>
    </div>
  )
}
