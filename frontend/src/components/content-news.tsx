import { contentNews } from '@/lib/content-revision'

const shownFirst = 4

export function ContentNews({ className }: { className?: string }) {
  const later = contentNews.slice(shownFirst)
  return (
    <div className={className}>
      <NewsList items={contentNews.slice(0, shownFirst)} />
      {later.length > 0 && (
        <details>
          <summary className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-4">還有 {later.length} 項</summary>
          <NewsList items={later} />
        </details>
      )}
    </div>
  )
}

function NewsList({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  )
}
