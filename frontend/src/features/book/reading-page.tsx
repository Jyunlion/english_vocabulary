import { Fragment, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { splitByFocus } from '@/lib/book'
import type { Paragraph, Reading } from './api'

export function ReadingPage() {
  const { readingId } = useParams()
  const reading = useQuery({
    queryKey: ['readings', readingId],
    queryFn: () => api<Reading>(`/readings/${readingId}`),
  })
  return (
    <>
      <Link to="/book" className="mb-4 -ml-1 inline-flex h-11 items-center gap-1 hover:underline">
        <ChevronLeft className="size-5" />
        全書
      </Link>
      <QueryState query={reading}>
        {({ title, translation, page, paragraphs }) => (
          <>
            <h1 lang="en" className="text-3xl font-bold text-balance">
              {title}
            </h1>
            <p className="mt-2 text-lg">{translation}</p>
            <p className="mt-2 text-muted-foreground">書本第 {page} 頁。點有底線的單字，可以查意思。</p>
            {paragraphs.map((paragraph, index) => (
              <ReadingParagraph key={index} paragraph={paragraph} />
            ))}
          </>
        )}
      </QueryState>
    </>
  )
}

function ReadingParagraph({ paragraph }: { paragraph: Paragraph }) {
  const [translated, setTranslated] = useState(false)
  return (
    <section className="mt-8">
      <p lang="en" className="text-lg leading-loose">
        {splitByFocus(paragraph).map(({ text, isFocus }, index) =>
          isFocus ? (
            <Link
              key={index}
              to={`/book?q=${encodeURIComponent(text.toLowerCase())}`}
              className="font-bold underline decoration-2 underline-offset-4"
            >
              {text}
            </Link>
          ) : (
            <Fragment key={index}>{text}</Fragment>
          ),
        )}
      </p>
      {translated && <p className="mt-2 leading-relaxed">{paragraph.translation}</p>}
      <Button
        variant="ghost"
        className="-ml-4 h-11 text-base text-muted-foreground"
        aria-expanded={translated}
        onClick={() => setTranslated(!translated)}
      >
        {translated ? '收起翻譯' : '看翻譯'}
      </Button>
    </section>
  )
}
