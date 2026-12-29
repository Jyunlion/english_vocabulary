import type { ReactNode } from 'react'
import { withoutRepeats, type Word } from '@/lib/book'
import { cn } from '@/lib/utils'

type Compared = { headword: string; meaning: string }

export function WordComparisons({ word: { headword, nearSynonym, mixUps = [] } }: { word: Word }) {
  if (!nearSynonym && mixUps.length === 0) return null
  return (
    <div className="@container space-y-2">
      {nearSynonym && (
        <Comparison title="意思相近，怎麼分">
          <Row words={[{ headword, meaning: '' }]} isThisWord>
            {nearSynonym.difference}
          </Row>
          {nearSynonym.others.map(({ difference, ...other }) => (
            <Row key={other.headword} words={[other]}>
              {difference}
            </Row>
          ))}
        </Comparison>
      )}
      {mixUps.length > 0 && (
        <Comparison title="拼法很像，怎麼分">
          {mixUps.map(({ tip, others }) => (
            <Row key={tip} words={others}>
              {tip}
            </Row>
          ))}
        </Comparison>
      )}
    </div>
  )
}

function Comparison({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-muted-foreground">{title}</h2>
      <ul className="@min-[17rem]:grid @min-[17rem]:grid-cols-[fit-content(38%)_1fr] @min-[17rem]:gap-x-3">{children}</ul>
    </section>
  )
}

function Row({ words, isThisWord = false, children }: { words: Compared[]; isThisWord?: boolean; children: ReactNode }) {
  return (
    <li className={cn('-mx-2 px-2 py-1 leading-snug @min-[17rem]:col-span-full @min-[17rem]:grid @min-[17rem]:grid-cols-subgrid', isThisWord && 'bg-field')}>
      <span className="block min-w-0 space-y-1">
        {words.map(({ headword, meaning }) => (
          <span key={headword} className="block">
            <span lang="en" className="block font-bold wrap-anywhere hyphens-auto">
              {headword}
            </span>
            {meaning && <span className="block text-sm text-muted-foreground">{withoutRepeats(meaning)}</span>}
          </span>
        ))}
      </span>
      <span className="block">{children}</span>
    </li>
  )
}
