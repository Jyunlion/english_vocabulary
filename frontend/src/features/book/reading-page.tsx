import { Fragment, useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { splitByFocus } from '@/lib/book'
import { cn } from '@/lib/utils'
import { fromToday, type Paragraph, type Reading } from './api'
import { savedPlace, savePlace } from './reading-place'
import { WordLookup } from './word-lookup'

const topMargin = 80
const scrollSettledMs = 200

export function ReadingPage() {
  const { readingId } = useParams()
  const { state } = useLocation() as { state: typeof fromToday | null }
  const cameFromToday = state?.from === fromToday.from
  const reading = useQuery({
    queryKey: ['readings', readingId],
    queryFn: () => api<Reading>(`/readings/${readingId}`),
  })
  return (
    <>
      <Link to={cameFromToday ? '/' : '/book'} className="mb-4 -ml-1 inline-flex h-11 items-center gap-1 hover:underline">
        <ChevronLeft className="size-5" />
        {cameFromToday ? '今天' : '全書'}
      </Link>
      <QueryState query={reading}>{(data) => <Article key={data.id} reading={data} />}</QueryState>
    </>
  )
}

function Article({ reading }: { reading: Reading }) {
  const { id, title, translation, page, extra, paragraphs } = reading
  const [lookup, setLookup] = useState<string | null>(null)
  const [place] = useState(() => savedPlace(id))
  const body = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function rememberPlace() {
      const current = [...(body.current?.children ?? [])].findIndex((paragraph) => paragraph.getBoundingClientRect().bottom > topMargin)
      if (current >= 0) savePlace(id, current)
    }
    let settling: number | undefined
    function onScroll() {
      window.clearTimeout(settling)
      settling = window.setTimeout(rememberPlace, scrollSettledMs)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.clearTimeout(settling)
      window.removeEventListener('scroll', onScroll)
    }
  }, [id])

  return (
    <article className={cn(lookup && 'pb-[55dvh]')}>
      <h1 lang="en" className="text-3xl font-bold text-balance">
        {title}
      </h1>
      <p className="mt-2 text-lg">{translation}</p>
      <p className="mt-2 text-muted-foreground">{extra ? `用到書本第 ${page} 頁以前的單字。` : `書本第 ${page} 頁。`}點有底線的單字，可以查意思。</p>
      {place > 0 && place < paragraphs.length && (
        <Button
          variant="outline"
          className="mt-5 h-12 text-base"
          onClick={() => body.current?.children[place].scrollIntoView({ block: 'start' })}
        >
          從上次讀到的地方繼續
        </Button>
      )}
      <div ref={body}>
        {paragraphs.map((paragraph, index) => (
          <ReadingParagraph key={index} paragraph={paragraph} onLookup={setLookup} />
        ))}
      </div>
      <FinishReading reading={reading} />
      {lookup && <WordLookup key={lookup} text={lookup} onClose={() => setLookup(null)} />}
    </article>
  )
}

function FinishReading({ reading }: { reading: Reading }) {
  const queryClient = useQueryClient()
  const finish = useMutation({
    mutationFn: () => api(`/readings/${reading.id}/finished`, 'PUT'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['readings'] }),
  })
  if (reading.finished || finish.isSuccess) {
    return (
      <div className="mt-10 border-t pt-6">
        <p role="status" className="text-xl font-bold">
          讀過了
        </p>
        <Button asChild variant="outline" className="mt-4 h-12 text-base">
          <Link to="/">回今天</Link>
        </Button>
      </div>
    )
  }
  return (
    <div className="mt-10 border-t pt-6">
      <Button className="h-14 w-full text-lg sm:w-56" disabled={finish.isPending} onClick={() => finish.mutate()}>
        讀完了
      </Button>
      {finish.error && (
        <p role="alert" className="mt-3 text-destructive">
          {finish.error.message}
        </p>
      )}
    </div>
  )
}

function ReadingParagraph({ paragraph, onLookup }: { paragraph: Paragraph; onLookup: (text: string) => void }) {
  const [translated, setTranslated] = useState(false)
  return (
    <section className="scroll-mt-4 pt-8">
      <p lang="en" className="text-lg leading-loose">
        {splitByFocus(paragraph).map(({ text, isFocus }, index) =>
          isFocus ? (
            <button
              key={index}
              type="button"
              className="cursor-pointer rounded-sm font-bold underline decoration-2 underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              onClick={() => onLookup(text.toLowerCase())}
            >
              {text}
            </button>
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
