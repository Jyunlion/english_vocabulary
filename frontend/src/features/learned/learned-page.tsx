import { useEffect, useRef, type ReactNode } from 'react'
import { ChevronDown, ChevronRight, ClipboardCheck, Headphones, ListChecks, LockKeyhole } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { BackLink } from '@/components/back-link'
import { BarRow } from '@/components/bar-row'
import { EmptyState } from '@/components/empty-state'
import { KeptDetails } from '@/components/kept-details'
import { ProgressFigure } from '@/components/progress-figure'
import { QueryState } from '@/components/query-state'
import { RowLink } from '@/components/row-link'
import { Button } from '@/components/ui/button'
import { fromLearned, useAffixes } from '@/features/book/api'
import { useSavedWords, useSaveWord } from '@/features/book/saved-words'
import { SharedStory } from '@/features/book/shared-story'
import { WordItem } from '@/features/book/word-item'
import { allMeanings, relationText } from '@/lib/book'
import { keptSummary, useSummary } from '@/lib/summary'
import { cn } from '@/lib/utils'
import { isPreparingExam } from '@/lib/target-date'
import { useClipPlayer } from '@/lib/use-clip-player'
import { firmKey, forgottenLatelyTotal, practiceForgottenLately, useRelatedTerms, useLearned } from './api'
import { useBeyondWords } from './beyond-words'
import { affixRound, waitingAffixes } from './affix-practice'
import { dayLabel } from './day-label'
import { listeningPath, practiceLeft } from './kept-practice'
import { canListen } from './clips'
import { examSize, keptExam } from './exam'
import { listeningCount, listeningKey } from './listening-words'
import { useExamWords } from './exam-api'
import { missedKindsOf, missedUseCount, missedUsesKey, wordsMissedBefore } from './missed-uses'
import { canMixUses, mixedSize, mixedUsesKey } from './mixed-uses'
import { useSyncedUses } from './synced-uses'
import { UseStandings } from './use-standings'
import { RecallShare, UpcomingReviews } from './recall-summary'
import { useSamples } from './use-samples'

const rowText = 'flex min-w-0 flex-1 flex-wrap items-center gap-x-3'
const startButton = 'inline-flex min-h-11 shrink-0 items-center rounded-md border bg-background px-3 shadow-xs'

function LockedExam({ learnedCount }: { learnedCount: number }) {
  return (
    <p className="flex min-h-14 flex-1 basis-60 items-center gap-3 border border-dashed px-4 py-2 text-muted-foreground">
      <LockKeyhole aria-hidden className="size-5 shrink-0" />
      <span className="flex-1">學滿 {examSize} 個，開放小考</span>
      <ProgressFigure spoken={`學過 ${learnedCount} 個`} done={learnedCount} total={examSize} />
    </p>
  )
}

export function LearnedPage() {
  const player = useClipPlayer()
  const isExamStarted = keptExam()?.submitted === false
  const learned = useLearned()
  const { data: summary = keptSummary() } = useSummary()
  return (
    <>
      <BackLink to="/" label="今天" />
      <h1 className="mb-6 text-3xl font-bold">學過的單字</h1>
      <QueryState query={learned}>
        {({ today, days, oftenForgotten, forgottenLately = [], forgottenLatelyCount, lookalikes, nearSynonyms = [], patterns = [], collocations = [], wordForms = [], firmWords = [], recall, recallBefore, longRecall, firmCount, firstWeek, upcoming }) =>
          days.length === 0 ? (
            <>
              <div className="mb-10">
                <EmptyState to="/study" action="開始學">
                  還沒有學過的單字
                </EmptyState>
              </div>
              {summary?.knownCount ? <RowLink to="/book" Icon={ListChecks} className="mb-10 border-t">早就會的 {summary.knownCount} 個在全書</RowLink> : null}
              <SavedWords />
            </>
          ) : (
            <>
              <RecallShare recall={recall} recallBefore={recallBefore} longRecall={longRecall} firmCount={firmCount} firstWeek={firstWeek} />
              <div className="mb-8 flex flex-wrap gap-3 empty:hidden">
                {summary && summary.learnedCount >= examSize && (
                  <Button asChild variant="outline" className="h-auto min-h-14 flex-1 basis-40 px-4 py-2 text-base whitespace-normal">
                    <Link to="/exam">
                      <ClipboardCheck aria-hidden className="size-5" />
                      {isExamStarted ? '接著小考' : `小考 ${examSize} 題`}
                    </Link>
                  </Button>
                )}
                {summary && summary.learnedCount < examSize && <LockedExam learnedCount={summary.learnedCount} />}
                {days.length > 1 && canListen(days.flatMap(({ words }) => words)) && (
                  <Button asChild variant="outline" className="h-auto min-h-14 flex-1 basis-40 px-4 py-2 text-base whitespace-normal">
                    <Link to={listeningPath('recent')}>
                      <Headphones aria-hidden className="size-5" />
                      連續播放最近學的 {days.reduce((sum, { words }) => sum + words.length, 0)} 個
                    </Link>
                  </Button>
                )}
              </div>
              {oftenForgotten.length + forgottenLately.length + lookalikes.length + nearSynonyms.length + patterns.length + collocations.length + wordForms.length > 0 && <h2 className="mb-3 text-xl font-bold">想多練一點</h2>}
              <div className="border-t">
                {oftenForgotten.length > 0 && (
                  <Fold
                    title="常忘記的"
                    count={oftenForgotten.length}
                    practice="forgotten"
                    hasSound={canListen(oftenForgotten)}
                  >
                    {oftenForgotten.map((word) => (
                      <WordItem key={word.id} word={word} note={`有 ${word.times} 天忘過`} player={player} />
                    ))}
                  </Fold>
                )}
                {forgottenLately.length > 0 && (
                  <Fold title="最近 7 天忘過的" count={forgottenLatelyTotal({ forgottenLately, forgottenLatelyCount })} practice="week" hasSound={canListen(forgottenLately)} practiceLabel={practiceForgottenLately({ forgottenLately, forgottenLatelyCount })} extra={<SharedStory words={forgottenLately} label="一篇用到這裡的" origin={fromLearned} className="ml-4" />}>
                    {forgottenLately.map((word) => (
                      <WordItem key={word.id} word={word} player={player} />
                    ))}
                  </Fold>
                )}
                {lookalikes.length > 0 && (
                  <Fold title="容易搞混的" count={lookalikes.length} practice="lookalikes" hasSound={canListen(lookalikes)}>
                    {lookalikes.map((word) => (
                      <WordItem key={word.id} word={word} note={`像 ${word.looksLike}`} player={player} />
                    ))}
                  </Fold>
                )}
                <SavedWords />
                <MissedUses />
                <MoreKinds isPreparing={summary ? isPreparingExam(summary) : false} hasMore={nearSynonyms.length + wordForms.length + patterns.length + collocations.length + firmWords.length > 0}>
                  <MixedUses />
                  {firmWords.length > 0 && (
                    <PracticeRow title="看中文想英文" note="已經記牢的" count={firmWords.length} practice={firmKey} />
                  )}
                  {nearSynonyms.length > 0 && (
                    <Fold title="意思相近的" count={nearSynonyms.length} practice="near-synonyms" hasSound={canListen(nearSynonyms)}>
                      {nearSynonyms.map((word) => (
                        <WordItem key={word.id} word={word} note={`和 ${word.nearSynonym?.others.map(({ headword }) => headword).join('、')} 相近`} player={player} />
                      ))}
                    </Fold>
                  )}
                  <ListeningPractice />
                  {wordForms.length > 0 && (
                    <Fold title="選詞性" sample={useSamples['word-form']} count={wordForms.length} practice="word-forms" hasSound={false}>
                      {wordForms.map((word) => (
                        <WordItem key={word.id} word={word} player={player} />
                      ))}
                    </Fold>
                  )}
                  {patterns.length > 0 && (
                    <Fold title="選介系詞" sample={useSamples.preposition} count={patterns.length} practice="patterns" hasSound={false}>
                      {patterns.map((word) => (
                        <WordItem key={word.id} word={word} player={player} />
                      ))}
                    </Fold>
                  )}
                  {collocations.length > 0 && (
                    <Fold title="選搭配" sample={useSamples.collocation} count={collocations.length} practice="collocations" hasSound={false}>
                      {collocations.map((word) => (
                        <WordItem key={word.id} word={word} player={player} />
                      ))}
                    </Fold>
                  )}
                  <RelatedTerms />
                  <LearnedAffixes />
                  <BeyondWords />
                </MoreKinds>
                <h2 className="mt-10 border-b pb-3 text-xl font-bold">最近學的</h2>
                {days.map(({ date, words }, index) => (
                  <Fold key={date} title={dayLabel(date, today)} count={words.length} startsOpen={index === 0 && summary?.notIntroduced !== 0} practice={date} hasSound={canListen(words)}>
                    {words.map((word) => (
                      <WordItem key={word.id} word={word} player={player} />
                    ))}
                  </Fold>
                ))}
                <UpcomingReviews upcoming={upcoming} today={today} />
                <Link to="/book" className="flex min-h-14 items-center gap-3 border-b text-lg outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
                  <span className="flex-1">更早學的，在全書</span>
                  <ChevronRight aria-hidden className="size-5 shrink-0" />
                </Link>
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

function SavedWords() {
  const { data: words = [] } = useSavedWords()
  const { remove } = useSaveWord()
  if (words.length === 0) return null
  const waiting = words.filter(({ isWaiting }) => isWaiting).length
  return (
    <Fold title="自己收的單字" count={words.length} practice="saved" practiceCount={waiting} practiceLabel={`${waiting < words.length ? '練習還沒記得的' : '練習這'} ${waiting} 個`} hasSound={false}>
      {words.map(({ id, term, meaning, sentence, isWaiting }) => (
        <div key={id} className="flex items-start gap-3 py-3">
          <p className="min-w-0 flex-1">
            <span lang="en" className="mr-3 text-lg font-bold break-words">
              {term}
            </span>
            {meaning}
            {!isWaiting && <span className="ml-2 text-muted-foreground">記得</span>}
            {sentence && (
              <span lang="en" className="mt-1 block text-muted-foreground">
                {sentence}
              </span>
            )}
          </p>
          <Button variant="ghost" className="-mr-2 h-11 shrink-0 text-base text-muted-foreground" aria-label={`不收了，${term}`} onClick={() => remove(term)}>
            不收了
          </Button>
        </div>
      ))}
    </Fold>
  )
}

function MissedUses() {
  const { isLoading } = useSyncedUses()
  const count = missedUseCount()
  if (isLoading || count === 0) return null
  return (
    <Fold
      title="上次答錯的"
      count={count}
      practice={missedUsesKey}
      hasSound={false}
      extra={<MissedWords />}
    />
  )
}

function MissedWords() {
  const { data = [] } = useExamWords()
  const player = useClipPlayer()
  const words = wordsMissedBefore(data)
  if (words.length === 0) return null
  return (
    <ul className="mb-4 ml-4 border-t">
      {words.map((word) => (
        <li key={word.id} className="border-b last:border-b-0">
          <WordItem word={word} note={`答錯的是${missedKindsOf(word).join('、')}`} player={player} />
        </li>
      ))}
    </ul>
  )
}

function MoreKinds({ isPreparing, hasMore, children }: { isPreparing: boolean; hasMore: boolean; children: ReactNode }) {
  const { data: terms } = useRelatedTerms()
  const { data: affixes = [] } = useAffixes()
  const { data: beyond } = useBeyondWords()
  const state = useLocation().state as { opensKinds?: boolean } | null
  const place = useRef<HTMLDivElement>(null)
  const isLoaded = terms !== undefined && beyond !== undefined
  useEffect(() => {
    if (state?.opensKinds && isLoaded) place.current?.scrollIntoView?.({ block: 'start' })
  }, [state?.opensKinds, isLoaded])
  if (!hasMore && !terms?.related.length && !terms?.remembered && !beyond?.words.length && affixRound(affixes).length === 0) return null
  return (
    <div ref={place} className="scroll-mt-4">
    <KeptDetails
      name="kinds"
      startsOpen={isPreparing || state?.opensKinds}
      className="group/kinds border-b"
      summary={
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <h3 className="flex-1 text-lg group-open/kinds:font-bold">其他種類的練習</h3>
          <ChevronDown aria-hidden className="size-5 shrink-0 group-open/kinds:rotate-180" />
        </summary>
      }
    >
      <div className="ml-4 border-t">{children}</div>
      <UseStandings className="mt-8 mb-4 ml-4" />
      {terms && terms.remembered > 0 && (
        <div className="mt-6 mb-6 ml-4">
          <BarRow name="記得的衍生字、同義字" value={terms.remembered} max={terms.size.derivatives + terms.size.synonyms} figure={`${terms.remembered} / ${terms.size.derivatives + terms.size.synonyms}`} />
        </div>
      )}
    </KeptDetails>
    </div>
  )
}

function MixedUses() {
  const { data } = useLearned()
  if (!data || !canMixUses(data)) return null
  return <PracticeRow title="混著考" note="詞性、介系詞、搭配、相近字" count={mixedSize} practice={mixedUsesKey} />
}

function ListeningPractice() {
  const { data } = useLearned()
  const count = data ? listeningCount(data) : 0
  if (count === 0) return null
  return <PracticeRow title="聽句子" note="要開聲音" count={count} practice={listeningKey} />
}

function BeyondWords() {
  const { data } = useBeyondWords()
  if (!data || data.words.length === 0) return null
  return <PracticeRow title="猜書外的字" note={`用字首字根猜意思${data.guessed > 0 ? `，猜對過 ${data.guessed} 個` : ''}`} count={data.words.length} practice="beyond" />
}

function RelatedTerms() {
  const { data } = useRelatedTerms()
  if (!data || data.related.length === 0) return null
  const { related: words, waiting } = data
  return (
    <Fold title="衍生字和同義字" count={waiting} practiceCount={words.length} practice="related" hasSound={false}>
      {words.map(({ id, headword, senses, relatedTo }) => (
        <p key={id} className="py-3">
          <span lang="en" className="mr-3 text-lg font-bold break-words">
            {headword}
          </span>
          {allMeanings(senses)}
          <span className="block text-muted-foreground">
            {relatedTo && relationText[relatedTo.relation]} <span lang="en">{relatedTo?.headword}</span>
          </span>
        </p>
      ))}
    </Fold>
  )
}

function LearnedAffixes() {
  const { data = [] } = useAffixes()
  const round = affixRound(data)
  if (round.length === 0) return null
  return (
    <Fold title="字首字根" count={waitingAffixes(data).length} practiceCount={round.length} practice="affixes" hasSound={false}>
      {round.map(({ id, headword, senses }) => (
        <p key={id} className="py-3">
          <span lang="en" className="mr-3 text-lg font-bold">
            {headword}
          </span>
          {allMeanings(senses)}
        </p>
      ))}
    </Fold>
  )
}

function PracticeRow({ title, note, count, practice }: { title: string; note: string; count: number; practice: string }) {
  const left = practiceLeft(practice)
  return (
    <Link to={`/practice/${practice}`} className="flex min-h-14 items-center gap-3 border-b py-2 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
      <span className={rowText}>
        <span className="flex-[1_1_7rem]">
          <span className="block text-lg">{title}</span>
          <span className="text-muted-foreground">{note}</span>
        </span>
        <span className="shrink-0 text-muted-foreground">{left > 0 ? `還剩 ${left} 個` : `${count} 個`}</span>
      </span>
      <span aria-hidden className={cn(startButton, 'mr-8')}>
        {left > 0 ? '接著練' : '練習'}
      </span>
    </Link>
  )
}

type FoldProps = { title: string; sample?: string; count: number; practiceCount?: number; startsOpen?: boolean; practice: string; hasSound: boolean; practiceLabel?: string; extra?: ReactNode; children?: ReactNode[] }

function Fold({ title, sample, count, practiceCount = count, startsOpen = false, practice, hasSound, practiceLabel = `${count > practiceCount ? '練習其中' : '練習這'} ${practiceCount} 個`, extra, children = [] }: FoldProps) {
  const left = practiceLeft(practice)
  const startLabel = left > 0 ? '接著練' : '練習'
  return (
    <div className="relative border-b">
      <KeptDetails
        name={practice}
        startsOpen={startsOpen}
        className="group/fold"
        summary={
          <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <div className={cn(rowText, 'py-2')}>
              <div className="flex-[1_1_7rem]">
                <h3 className="text-lg group-open/fold:font-bold">{title}</h3>
                {sample && (
                  <p lang="en" className="text-muted-foreground">
                    {sample}
                  </p>
                )}
              </div>
              <span className="shrink-0 text-muted-foreground">{left > 0 ? `還剩 ${left} 個` : `${count} 個`}</span>
            </div>
            {practiceCount > 0 && (
              <span aria-hidden className={cn(startButton, 'invisible')}>
                {startLabel}
              </span>
            )}
            <ChevronDown aria-hidden className="size-5 shrink-0 group-open/fold:rotate-180" />
          </summary>
        }
      >
        {hasSound && (
          <Button asChild variant="outline" className="mb-4 ml-4 h-12 text-base">
            <Link to={listeningPath(practice)}>
              <Headphones aria-hidden className="size-5" />
              連續播放
            </Link>
          </Button>
        )}
        {extra}
        {children.length > 0 && (
          <ul className="mb-4 ml-4 border-t">
            {children.map((child, index) => (
              <li key={index} className="border-b last:border-b-0">
                {child}
              </li>
            ))}
          </ul>
        )}
      </KeptDetails>
      {practiceCount > 0 && (
        <Link to={`/practice/${practice}`} aria-label={left > 0 ? `接著練，還剩 ${left} 個` : practiceLabel} className={cn(startButton, sample ? 'top-3' : 'top-1.5', 'absolute right-8 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50')}>
          {startLabel}
        </Link>
      )}
    </div>
  )
}
