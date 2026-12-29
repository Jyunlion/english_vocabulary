import { ChevronDown, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { siteNews, useSiteNews } from '@/lib/site-news'
import type { Summary } from '@/lib/summary'

export function SiteUpdate({ summary }: { summary: Summary }) {
  const { isNew, dismiss } = useSiteNews(summary)
  if (!isNew) return null
  return (
    <section className="relative border-y">
      <details className="group/news">
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 pr-12 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <h2 className="font-bold">網站更新了，進度都還在</h2>
          <ChevronDown aria-hidden className="size-5 shrink-0 group-open/news:rotate-180" />
        </summary>
        <ul className="list-disc space-y-1 pt-1 pb-5 pl-5">
          {siteNews.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </details>
      <Button variant="ghost" className="absolute top-1 right-0 size-12" aria-label="收起更新通知" onClick={dismiss}>
        <X className="size-5" />
      </Button>
    </section>
  )
}
