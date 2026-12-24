import { Link, useNavigate } from 'react-router'
import { ExtraWordsButton } from '@/components/extra-words-button'
import { Button } from '@/components/ui/button'
import { fromToday } from '@/features/book/api'
import { AffixesLink } from '@/features/learned/affixes-link'
import { ExamLink } from '@/features/learned/exam-link'
import { RelatedTermsLink } from '@/features/learned/related-terms-link'
import { SavedWordsLink } from '@/features/learned/saved-words-link'
import { practiceLeft } from '@/features/learned/kept-practice'
import { minutesFor } from '@/lib/pace'
import { cameBackAfterBreak, canLearnMore, describeBacklog, describeCatchingUp, inRound, isExtra, stepsInRound, type Summary } from '@/lib/summary'

const askedAgainLater = '學過的單字會在快忘記時再問你，通常隔幾天。'

export function Assignment({ summary }: { summary: Summary }) {
  const navigate = useNavigate()
  const total = inRound(summary)
  const started = summary.introducedToday + summary.reviewedToday > 0
  const recalledToday = summary.reviewedToday - summary.knownToday
  if (total === 0) {
    return (
      <section className="bg-field px-5 py-8 sm:px-8 sm:py-10">
        <h1 className="text-3xl font-bold sm:text-4xl">{started ? '今天的份做完了' : '今天沒有要學的'}</h1>
        <p className="mt-3 text-lg">
          {summary.dueTomorrow > 0 ? `明天要複習 ${summary.dueTomorrow} 個單字。` : `明天沒有要複習的單字。${summary.learnedCount > 0 ? askedAgainLater : ''}`}
        </p>
        {canLearnMore(summary) && (
          <div className="mt-7">
            <ExtraWordsButton summary={summary} onAdded={() => void navigate('/study')} />
          </div>
        )}
        <ForgottenPractice summary={summary} />
        <SavedWordsLink />
        <RelatedTermsLink />
        <AffixesLink />
        <ExamLink summary={summary} />
      </section>
    )
  }
  if (summary.roundFinished) {
    return (
      <section className="bg-field px-5 py-8 sm:px-8 sm:py-10">
        <h1 className="text-3xl leading-snug font-bold sm:text-4xl">今天的一輪做完了</h1>
        <p className="mt-3 text-lg">{describeBacklog(summary)}</p>
        <Button asChild variant="outline" className="mt-7 h-14 w-full text-lg sm:w-56">
          <Link to="/study">再複習 {summary.reviewsInRound} 個</Link>
        </Button>
        {canLearnMore(summary) && (
          <div className="mt-3">
            <ExtraWordsButton summary={summary} onAdded={() => void navigate('/study')} />
          </div>
        )}
        <ForgottenPractice summary={summary} />
        <SavedWordsLink />
        <RelatedTermsLink />
        <AffixesLink />
        <ExamLink summary={summary} />
      </section>
    )
  }
  if (isExtra(summary)) {
    return (
      <section className="bg-field px-5 py-8 sm:px-8 sm:py-10">
        <h1 className="text-3xl leading-snug font-bold sm:text-4xl">今天的份做完了</h1>
        <p className="mt-3 text-lg">你加了 {summary.newInRound} 個新單字，想學再學，不學也沒關係。</p>
        <Button asChild variant="outline" className="mt-7 h-14 w-full text-lg sm:w-56">
          <Link to="/study">學這 {summary.newInRound} 個</Link>
        </Button>
      </section>
    )
  }
  const parts = [
    summary.reviewsInRound > 0 && `複習 ${summary.reviewsInRound} 個`,
    summary.newInRound > 0 && `學 ${summary.newInRound} 個新單字`,
    summary.toRecall > 0 && `回想看過的 ${summary.toRecall} 個`,
  ]
  return (
    <section className="bg-field px-5 py-8 sm:px-8 sm:py-10">
      <h1 className="text-3xl leading-snug font-bold sm:text-4xl">{parts.filter(Boolean).join('，')}</h1>
      <p className="mt-3 text-lg">共 {stepsInRound(summary)} 步，大約 {minutesFor(stepsInRound(summary))} 分鐘，隨時可以離開，下次接著學。</p>
      {summary.reviewsDue > summary.reviewsInRound && (
        <p className="mt-3">
          {summary.reviewsInRound > 0 ? '先複習最容易忘的。' : '複習今天做滿一輪了。'}
          {describeCatchingUp(summary)}
        </p>
      )}
      {cameBackAfterBreak(summary) && <p className="mt-3">沒來那幾天的複習排在一起，所以比較多。最容易忘的排在前面，先做五分鐘也有用；做完就會慢慢回到平常的量。</p>}
      {summary.newInRound > 0 && summary.newInRound <= summary.newGoal && summary.introducedToday === 0 && summary.newGoal < summary.newPerDay && (
        <p className="mt-3">等著複習的比較多，今天的新單字從 {summary.newPerDay} 個減為 {summary.newGoal} 個。</p>
      )}
      {!started && summary.learnedCount > 0 && summary.reviewsDue + summary.toRecall === 0 && <p className="mt-3">今天沒有要複習的。{askedAgainLater}</p>}
      {recalledToday > 0 && <p className="mt-3">今天已經回想 {recalledToday} 個。</p>}
      {summary.newInRound > 0 && <p className="mt-3">新單字先看一遍，最後再回想一遍。</p>}
      <Button asChild className="mt-7 h-14 w-full text-lg sm:w-56">
        <Link to="/study">{started ? '繼續' : '開始'}</Link>
      </Button>
    </section>
  )
}

function ForgottenPractice({ summary }: { summary: Summary }) {
  if (summary.forgottenCount === 0 || practiceLeft('forgotten') > 0) return null
  return (
    <p className="mt-5">
      還有力氣的話，
      <Link to="/practice/forgotten" state={fromToday} className="inline-flex min-h-11 items-center font-bold underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        練一練忘過兩次以上的 {summary.forgottenCount} 個
      </Link>
    </p>
  )
}
