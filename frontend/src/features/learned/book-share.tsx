import { BookBar } from '@/components/book-bar'
import type { Summary } from '@/lib/summary'

export function BookShare({ summary }: { summary: Summary }) {
  const { learnedCount, wordCount } = summary
  return (
    <section className="mb-8">
      <h2>
        <span className="sr-only">
          整本書 {wordCount.toLocaleString('en-US')} 個單字，學過 {learnedCount.toLocaleString('en-US')} 個
        </span>
        <span aria-hidden className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
          <span className="text-6xl leading-none font-bold tracking-tight lg:text-8xl">{learnedCount.toLocaleString('en-US')}</span>
          <span className="text-2xl lg:text-3xl">/ {wordCount.toLocaleString('en-US')}</span>
        </span>
        <span aria-hidden className="mt-2 mb-3 block font-bold">
          整本書學過的單字
        </span>
      </h2>
      <BookBar isQuiet summary={summary} />
    </section>
  )
}
