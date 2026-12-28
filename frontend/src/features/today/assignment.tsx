import { Link, useNavigate } from 'react-router'
import { ExtraWordsButton } from '@/components/extra-words-button'
import { Button } from '@/components/ui/button'
import { describeDayStart } from '@/lib/kept-today'
import { describePages } from '@/lib/pages'
import { minutesFor } from '@/lib/pace'
import { useEnterToOpen } from '@/lib/shortcuts'
import { canLearnMore, describeBacklog, describeCatchingUp, describeLaterReviews, describePagesToday, describeReturn, inRound, reviewsTomorrow, stepsInRound, type Summary } from '@/lib/summary'
import { PracticeOffer } from './practice-offer'

const reviewsBetweenNewWords = 10
const askedAgainLater = '學過的單字會在快忘記時再問你，通常隔幾天。'

export function Assignment({ summary }: { summary: Summary }) {
  const navigate = useNavigate()
  const total = inRound(summary)
  const comeback = describeReturn(summary)
  const started = summary.introducedToday + summary.reviewedToday > 0
  const recalledToday = summary.reviewedToday - summary.knownToday
  const dayStart = describeDayStart(summary.days.at(-2)?.active === true)
  if (total === 0) {
    return (
      <section className="bg-field px-5 py-8 sm:px-8 sm:py-10">
        <h1 className="text-3xl font-bold sm:text-4xl">{started ? '今天的份做完了' : '今天沒有要學的'}</h1>
        <p className="mt-3 text-lg">
          {started && '可以休息了。'}
          {describePagesToday(summary)}
          {summary.dueTomorrow > 0 ? `明天要複習 ${reviewsTomorrow(summary)} 個單字。${describeLaterReviews(summary) ?? ''}` : `明天沒有要複習的單字。${summary.learnedCount > 0 ? askedAgainLater : ''}`}
        </p>
        {dayStart && <p className="mt-3">{dayStart}</p>}
        {canLearnMore(summary) && (
          <div className="mt-7">
            <ExtraWordsButton summary={summary} onAdded={() => void navigate('/study')} />
          </div>
        )}
        <PracticeOffer summary={summary} />
      </section>
    )
  }
  if (summary.roundFinished) {
    return (
      <section className="bg-field px-5 py-8 sm:px-8 sm:py-10">
        <h1 className="text-3xl leading-snug font-bold sm:text-4xl">今天的一輪做完了</h1>
        <p className="mt-3 text-lg">{describeBacklog(summary)}</p>
        {dayStart && <p className="mt-3">{dayStart}</p>}
        <Button asChild variant="outline" className="mt-7 h-14 w-full text-lg sm:w-56">
          <Link to="/study">再複習 {summary.reviewsInRound} 個</Link>
        </Button>
        {canLearnMore(summary) && (
          <div className="mt-3">
            <ExtraWordsButton summary={summary} onAdded={() => void navigate('/study')} />
          </div>
        )}
        <PracticeOffer summary={summary} />
      </section>
    )
  }
  if (summary.extraRound) {
    const hasSeen = summary.toRecall + summary.reviewsInRound > 0
    return (
      <section className="bg-field px-5 py-8 sm:px-8 sm:py-10">
        <h1 className="text-3xl leading-snug font-bold sm:text-4xl">今天的份做完了</h1>
        <p className="mt-3 text-lg">{hasSeen ? `多學的還剩 ${stepsInRound(summary)} 步，想做再做；不做的話，看過的明天會再問。` : `你加了 ${summary.newInRound} 個新單字，想學再學，不學也沒關係。`}</p>
        <Button asChild variant="outline" className="mt-7 h-14 w-full text-lg sm:w-56">
          <Link to="/study">{hasSeen ? '接著學' : `學這 ${summary.newInRound} 個`}</Link>
        </Button>
      </section>
    )
  }
  const parts = [
    summary.reviewsInRound > 0 && `複習 ${summary.reviewsInRound} 個`,
    summary.newInRound > 0 && `學 ${summary.newInRound} 個新單字`,
    summary.toRecall > 0 && `回想看過的 ${summary.toRecall} 個`,
  ].filter((part) => part !== false)
  return (
    <section className="bg-field px-5 py-8 sm:px-8 sm:py-10">
      <h1 className="text-[min(1.875rem,7.4vw)] leading-snug font-bold sm:text-4xl">
        {parts.map((part, index) => (
          <span key={part} className="inline-block">
            {part}
            {index < parts.length - 1 && '，'}
          </span>
        ))}
      </h1>
      {comeback && <p className="mt-3 text-lg font-bold">{comeback}</p>}
      <p className="mt-3 text-lg">共 {stepsInRound(summary)} 步，大約 {minutesFor(stepsInRound(summary))} 分鐘，隨時可以離開，下次接著學。</p>
      <StartButton>{started ? '繼續' : '開始'}</StartButton>
      <div className="mt-6 space-y-3 empty:hidden">
        {dayStart && <p>{dayStart}</p>}
        {summary.reviewsDue > summary.reviewsInRound && (
          <p>
            {summary.reviewsInRound > 0 ? '先複習最容易忘的。' : '複習今天做滿一輪了。'}
            {describeCatchingUp(summary)}
          </p>
        )}
        {summary.newInRound > 0 && summary.introducedToday - summary.knownToday + summary.newInRound <= summary.newGoal && summary.newGoal < summary.newPerDay && (
          <p>等著複習的比較多，今天的新單字從 {summary.newPerDay} 個減為 {summary.newGoal} 個{(summary.carriedOverToday ?? 0) > 0 && `，包含之前看過、還沒回想的 ${summary.carriedOverToday} 個`}。</p>
        )}
        {!started && summary.learnedCount > 0 && summary.reviewsDue + summary.toRecall === 0 && <p>今天沒有要複習的。{askedAgainLater}</p>}
        {recalledToday > 0 && <p>今天已經回想 {recalledToday} 個。</p>}
        {summary.newInRound > 0 && <p>新單字{summary.newPages && summary.newPages.length > 0 && `在書本${describePages(summary.newPages)}，`}{summary.reviewsInRound > reviewsBetweenNewWords && '穿插在複習之間，'}先看一遍，等一下再回想一遍。</p>}
      </div>
    </section>
  )
}

function StartButton({ children }: { children: string }) {
  useEnterToOpen('/study')
  return (
    <Button asChild className="mt-6 h-14 w-full text-lg sm:w-56">
      <Link to="/study" aria-keyshortcuts="Enter">
        {children}
      </Link>
    </Button>
  )
}
