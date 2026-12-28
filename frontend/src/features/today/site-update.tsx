import { Button } from '@/components/ui/button'
import { siteNews, useSiteNews } from '@/lib/site-news'
import type { Summary } from '@/lib/summary'

export function SiteUpdate({ summary }: { summary: Summary }) {
  const { isNew, dismiss } = useSiteNews(summary)
  if (!isNew) return null
  return (
    <section>
      <h2 className="text-xl font-bold">網站更新了，你的進度都還在</h2>
      <p className="mt-3">不用多做什麼，照平常學就好。多了這些，用得到再用：</p>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {siteNews.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <Button variant="outline" className="mt-4 h-12 text-base" onClick={dismiss}>
        知道了
      </Button>
    </section>
  )
}
