import type { ReactNode } from 'react'
import type { Word } from '@/lib/book'

export function WordUsage({ word: { pattern, collocation, usageNote } }: { word: Word }) {
  const phrases = [pattern, collocation].filter((phrase) => phrase != null)
  if (phrases.length === 0 && !usageNote) return null
  return (
    <div className="space-y-1.5">
      {phrases.length > 0 && (
        <Line label="常用搭配">
          <ul className="flex min-w-0 flex-1 flex-wrap gap-x-5 gap-y-1">
            {phrases.map(({ phrase, meaning }) => (
              <li key={phrase}>
                <span lang="en" className="mr-2 font-bold">
                  {phrase}
                </span>
                <span className="inline-block">{meaning}</span>
              </li>
            ))}
          </ul>
        </Line>
      )}
      {usageNote && (
        <Line label="用的時候">
          <span className="min-w-0 flex-1">{usageNote}</span>
        </Line>
      )}
    </div>
  )
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      {children}
    </div>
  )
}
