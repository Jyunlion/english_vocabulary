import type { ReactNode } from 'react'
import { ChevronDown, ChevronLeft } from 'lucide-react'
import { Link } from 'react-router'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { WordItem } from '@/features/book/word-item'
import { relationLabel } from '@/lib/book'
import { useClipPlayer } from '@/lib/use-clip-player'
import { useRelatedTerms, useLearned } from './api'
import { dayLabel } from './day-label'
import { practiceLeft } from './kept-practice'
import { canListen } from './clips'
import { RecallShare, UpcomingReviews } from './recall-summary'

export function LearnedPage() {
  const player = useClipPlayer()
  const learned = useLearned()
  return (
    <>
      <Link to="/" className="mb-4 -ml-1 inline-flex h-11 items-center gap-1 hover:underline">
        <ChevronLeft className="size-5" />
        今天
      </Link>
      <h1 className="mb-6 text-3xl font-bold">學過的單字</h1>
      <QueryState query={learned}>
        {({ today, days, oftenForgotten, lookalikes, recall, recallBefore, firmCount, upcoming }) =>
          days.length === 0 ? (
            <p>還沒有學過的單字。</p>
          ) : (
            <>
              <RecallShare recall={recall} recallBefore={recallBefore} firmCount={firmCount} />
              {days.length > 1 && canListen(days.flatMap(({ words }) => words)) && (
                <Button asChild variant="outline" className="mb-8 h-auto min-h-12 py-2 text-base whitespace-normal">
                  <Link to="/listen/recent">連續播放最近學的 {days.reduce((sum, { words }) => sum + words.length, 0)} 個</Link>
                </Button>
              )}
              <div className="border-t">
                {oftenForgotten.length > 0 && (
                  <Fold
                    title="常忘記的"
                    count={oftenForgotten.length}
                    practice="forgotten"
                    hasSound={canListen(oftenForgotten)}
                  >
                    {oftenForgotten.map((word) => (
                      <WordItem key={word.id} word={word} note={`忘過 ${word.times} 次`} player={player} />
                    ))}
                  </Fold>
                )}
                {lookalikes.length > 0 && (
                  <Fold title="容易搞混的" count={lookalikes.length} practice="lookalikes" hasSound={canListen(lookalikes)} hint="想加別的單字：打開任何一個單字，展開「同字根、容易搞混的單字」，按「加一個我會搞混的單字」。">
                    {lookalikes.map((word) => (
                      <WordItem key={word.id} word={word} note={`像 ${word.looksLike}`} player={player} />
                    ))}
                  </Fold>
                )}
                <RelatedTerms />
                <UpcomingReviews upcoming={upcoming} today={today} />
                {days.map(({ date, words }, index) => (
                  <Fold key={date} title={dayLabel(date, today)} count={words.length} startsOpen={index === 0} practice={date} hasSound={canListen(words)}>
                    {words.map((word) => (
                      <WordItem key={word.id} word={word} note={word.status === 'new' ? '還沒回想' : undefined} player={player} />
                    ))}
                  </Fold>
                ))}
                <p className="mt-6 text-muted-foreground">只列出最近 7 個有學新單字的日子。更早的單字可以在「全書」找。</p>
                {player.failure && (
                  <p role="alert" className="sticky bottom-0 bg-background py-4 text-destructive">
                    {player.failure}
                  </p>
                )}
              </div>
            </>
          )
        }
      </QueryState>
    </>
  )
}

function RelatedTerms() {
  const { data } = useRelatedTerms()
  if (!data || data.related.length === 0) return null
  const { related: words, waiting } = data
  return (
    <Fold title="衍生字和同義字" count={words.length} practice="related" hasSound={false} hint={`寫在學過的單字說明裡，還沒記得的${waiting > words.length ? `有 ${waiting} 個，先練單字最近才學的這些` : '都在這裡'}。`}>
      {words.map(({ id, headword, senses, relatedTo }) => (
        <p key={id} className="py-3">
          <span lang="en" className="mr-3 text-lg font-bold break-words">
            {headword}
          </span>
          {senses.map(({ meaning }) => meaning).join('；')}
          <span className="block text-muted-foreground">
            {relatedTo && relationLabel[relatedTo.relation]} <span lang="en">{relatedTo?.headword}</span>
          </span>
        </p>
      ))}
    </Fold>
  )
}

type FoldProps = { title: string; count: number; startsOpen?: boolean; practice: string; hasSound: boolean; hint?: string; children: ReactNode[] }

function Fold({ title, count, startsOpen = false, practice, hasSound, hint, children }: FoldProps) {
  const left = practiceLeft(practice)
  return (
    <details open={startsOpen} className="group/fold border-b">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <h2 className="flex-1 text-lg group-open/fold:font-bold">{title}</h2>
        <span className="text-muted-foreground">{count} 個</span>
        <ChevronDown aria-hidden className="size-5 shrink-0 group-open/fold:rotate-180" />
      </summary>
      <div className="mb-4 ml-4 flex flex-wrap gap-3">
        <Button asChild variant="outline" className="h-12 text-base">
          <Link to={`/practice/${practice}`}>{left > 0 ? `接著練，還剩 ${left} 個` : `練習這 ${count} 個`}</Link>
        </Button>
        {hasSound && (
          <Button asChild variant="outline" className="h-12 text-base">
            <Link to={`/listen/${practice}`}>連續播放</Link>
          </Button>
        )}
      </div>
      {hint && <p className="mb-4 ml-4">{hint}</p>}
      <ul className="mb-4 ml-4 border-t">
        {children.map((child, index) => (
          <li key={index} className="border-b last:border-b-0">
            {child}
          </li>
        ))}
      </ul>
    </details>
  )
}
