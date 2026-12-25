import { contentNews } from '@/lib/content-revision'
import { cn } from '@/lib/utils'

export function ContentNews({ className }: { className?: string }) {
  return (
    <ul className={cn('list-disc space-y-1 pl-5', className)}>
      {contentNews.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  )
}
