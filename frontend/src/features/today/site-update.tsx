import { Sparkles } from 'lucide-react'
import { RowLink } from '@/components/row-link'
import { siteNews, useSiteNews } from '@/lib/site-news'
import type { Summary } from '@/lib/summary'
import { NoteLine } from './note-line'

export function SiteUpdate({ summary }: { summary: Summary }) {
  const { isNew, dismiss } = useSiteNews(summary)
  if (!isNew) return null
  return (
    <NoteLine Icon={Sparkles} title="網站更新了" dismissLabel="收起更新通知" onDismiss={dismiss}>
      <h3 className="text-muted-foreground">進度都還在，這些搬到這裡：</h3>
      <ul className="divide-y">
        {siteNews.map(({ text, to }) => (
          <li key={to}>
            <RowLink to={to} className="border-b-0">{text}</RowLink>
          </li>
        ))}
      </ul>
    </NoteLine>
  )
}
