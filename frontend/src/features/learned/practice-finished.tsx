import type { ReactNode } from 'react'
import { CalendarClock } from 'lucide-react'
import { Link } from 'react-router'
import { IconLine } from '@/components/icon-line'
import { FinishHero } from '@/components/finish-hero'
import { NextLink } from '@/components/next-link'
import { Button } from '@/components/ui/button'
import { fromLearned, fromToday, type StudiedWord } from '@/features/book/api'
import { firstNotPassed, isReadingOffer, usePassedOffers, usePracticeOffers } from '@/features/today/practice-offers'
import { allMeanings } from '@/lib/book'
import { keptSummary, useSummary, type Summary } from '@/lib/summary'
import { cn } from '@/lib/utils'
import { useDoubleTapGuard } from '@/lib/use-double-tap'
import { useTopOfScreen } from '@/lib/use-top-of-screen'
import { useWayBack } from '@/lib/use-way-back'
import { firstTomorrow } from './asked-tomorrow'
import { useBeyondWords } from './beyond-words'
import { FilledField } from './filled-field'
import { readingPath } from './kept-practice'
import { FinishedLink, footerButton, roundFooter } from './question-stage'
import { ReviewTomorrow } from './review-tomorrow'
import { usePaths, weakestUse } from './use-results'
import { UseStandings } from './use-standings'

type FinishedProps = { chosen: string; total: number; missed: StudiedWord[]; noteOf: (word: StudiedWord) => ReactNode; leaveTo: string; asksUse: boolean; isGuessing: boolean; helpedCount: number; clue: string | null; canSchedule: boolean; isRepeat: boolean; isScheduled: boolean; onScheduled: () => void; onRepeat: (missed: StudiedWord[]) => void }

export function PracticeFinished({ chosen, total, missed, noteOf, leaveTo, asksUse, isGuessing, helpedCount, clue, canSchedule, isRepeat, isScheduled, onScheduled, onRepeat }: FinishedProps) {
  const verb = isGuessing ? '猜對' : '記得'
  const heading = useTopOfScreen()
  const goBack = useWayBack(leaveTo)
  const weakest = asksUse && total > 0 ? weakestUse() : undefined
  const unlessDoubleTap = useDoubleTapGuard(null)
  const missedInReviews = missed.filter(({ isSaved, dueInDays, learnedElsewhere }) => !isSaved && (dueInDays !== null || learnedElsewhere))
  const hasMissed = missed.length > 0
  const leaveName = nameOfPlace(leaveTo)
  const weakestLink = weakest && weakest.clue !== clue ? weakest : undefined
  const hasStandings = asksUse && total > 0
  const hasDetails = hasMissed || hasStandings || weakestLink !== undefined
  const goesElsewhere = leaveTo !== '/'
  const right = total - missed.length
  const missedName = asksUse ? '答錯' : isGuessing ? '第一次沒猜對' : '還不熟'
  return (
    <>
      {total > 0 ? (
        <FinishHero
          ref={heading}
          title={hasMissed ? '練完了' : `都${verb}了`}
          spokenTitle={`${hasMissed ? `${total} 個一次就${verb} ${right} 個` : `${total} 個都一次就${verb}了`}${helpedCount > 0 ? `，其中 ${helpedCount} 個先看了拆解` : ''}`}
          figures={[
            { count: right - helpedCount, name: isGuessing && !isRepeat ? '直接猜對' : `一次就${verb}` },
            { count: helpedCount, name: '看拆解後猜對' },
            { count: missed.length, name: missedName },
          ].filter(({ count }) => count > 0)}
          fillsScreen={!hasDetails}
        >
          <div role="status" className="mt-5 empty:hidden">
            {!asksUse && !canSchedule && isRepeat && <p>剛看過答案，這次不算</p>}
          </div>
          {isGuessing && <GuessedSoFar />}
        </FinishHero>
      ) : (
        <FilledField>
          <h1 ref={heading} tabIndex={-1} className="text-3xl leading-snug font-bold text-balance outline-none">
            {isGuessing ? '目前沒有猜得出來的字' : '沒有可以練習的單字'}
          </h1>
        </FilledField>
      )}
      <AnotherGroup chosen={chosen} isFromToday={leaveTo === '/'} />
      {hasDetails && (
        <div className="space-y-7 px-5 py-6 sm:px-8">
          {hasMissed && (
            <section>
              <h2 className="mb-2 font-bold">
                {missedName}的 {missed.length} 個
              </h2>
              <ul className="divide-y border-y">
                {missed.map((word) => (
                  <li key={word.id} className="py-2">
                    <span lang="en" className="mr-3 text-lg font-bold break-words">
                      {word.headword}
                    </span>
                    {allMeanings(word.senses)}
                    {noteOf(word)}
                  </li>
                ))}
              </ul>
              {!asksUse && <ReviewTomorrow wordIds={missedInReviews.map(({ id }) => id)} firstTomorrow={firstTomorrow(missedInReviews)} isOffered={canSchedule} isScheduled={isScheduled} onScheduled={onScheduled} />}
              {asksUse && (
                <div role="status" className="mt-4">
                  <IconLine Icon={CalendarClock}>答錯的收在「上次答錯的」，明天起可以再考</IconLine>
                </div>
              )}
            </section>
          )}
          {hasStandings && <UseStandings />}
          <div className="flex flex-wrap gap-3 empty:hidden">
            {weakestLink && (
              <Button asChild variant="outline" className="h-auto min-h-12 max-w-full px-5 py-2 text-lg whitespace-normal">
                <Link to={usePaths[weakestLink.clue]}>練錯得最多的：{weakestLink.name}</Link>
              </Button>
            )}
            {hasMissed && goesElsewhere && (
              <Button asChild variant="outline" className="h-auto min-h-12 max-w-full px-5 py-2 text-lg whitespace-normal">
                <Link to={leaveTo} onClick={goBack}>{leaveName}</Link>
              </Button>
            )}
          </div>
        </div>
      )}
      <footer className={cn(roundFooter, 'flex flex-wrap gap-3')}>
        {!hasMissed && goesElsewhere && (
          <FinishedLink to={leaveTo} variant="outline" onClick={goBack}>
            {leaveName}
          </FinishedLink>
        )}
        <FinishedLink to="/" variant={hasMissed ? 'outline' : 'default'}>
          回到今天
        </FinishedLink>
        {hasMissed && (
          <Button className={footerButton} onClick={unlessDoubleTap(() => onRepeat(missed))}>
            再練這 {missed.length} 個
          </Button>
        )}
      </footer>
    </>
  )
}

function AnotherGroup({ chosen, isFromToday }: { chosen: string; isFromToday: boolean }) {
  const { data: summary = keptSummary() } = useSummary()
  return <div className="px-5 pt-5 pb-2 empty:hidden sm:px-8">{summary && <NextGroup summary={summary} chosen={chosen} state={isFromToday ? fromToday : fromLearned} />}</div>
}

function NextGroup({ summary, chosen, state }: { summary: Summary; chosen: string; state: object }) {
  const offers = usePracticeOffers(summary)
  const passed = usePassedOffers()
  if (!offers) return <div className="min-h-18" />
  const offer = firstNotPassed(offers.filter(({ name }) => name !== chosen && !isReadingOffer(name)), passed)
  return offer && <NextLink to={offer.to} state={{ ...state, ...offer.state }} action={offer.action} lead={offer.lead} />
}

function nameOfPlace(path: string) {
  if (path === '/learned') return '練別組'
  if (path === '/calendar') return '回到學習紀錄'
  if (path === '/affixes') return '回到一覽表'
  if (path === '/exam') return '回到小考'
  return path.startsWith(readingPath('')) ? '回到短文' : '回到這一組'
}

function GuessedSoFar() {
  const { data, isFetching } = useBeyondWords()
  return <p className="mt-5 min-h-7 text-lg">{!isFetching && data && data.guessed > 0 && `第一次就猜對的，累計 ${data.guessed} 個`}</p>
}
