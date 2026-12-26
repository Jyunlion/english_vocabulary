import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { progress, stepsLeft, type Session } from '@/features/study/session'
import { studyDay } from '@/lib/kept-today'
import { useOutbox, waitingText } from '@/lib/outbox'
import { minutesFor } from '@/lib/pace'
import { UnfinishedStory } from './story-link'
import { TodayPractices } from './today-practices'

export function WaitingRound({ session }: { session: Session }) {
  const isNew = ({ mode }: Session['pending'][number]) => mode === 'learn'
  const newWords = session.pending.filter(isNew).length
  const reviews = session.pending.length - newWords
  const parts = [reviews > 0 && `複習 ${reviews} 個`, newWords > 0 && `學 ${newWords} 個新單字`]
  const steps = stepsLeft(session)
  return (
    <section className="bg-field px-5 py-8 sm:px-8 sm:py-10">
      <h1 className="text-3xl leading-snug font-bold sm:text-4xl">{parts.filter(Boolean).join('，')}</h1>
      <p className="mt-3 text-lg">共 {steps} 步，大約 {minutesFor(steps)} 分鐘，隨時可以離開，下次接著學。</p>
      <Button asChild className="mt-7 h-14 w-full text-lg sm:w-56">
        <Link to="/study">{session.learned + session.recalled + session.known > 0 ? '繼續' : '開始'}</Link>
      </Button>
    </section>
  )
}

type OfflineRoundProps = { session: Session; isExtra: boolean }

export function OfflineRound(props: OfflineRoundProps) {
  return (
    <div className="space-y-10">
      <OfflineRoundState {...props} />
      <TodayPractices date={studyDay()} />
      <UnfinishedStory />
    </div>
  )
}

function OfflineRoundState({ session, isExtra }: OfflineRoundProps) {
  const outbox = useOutbox()
  if (session.pending.length === 0) {
    return (
      <section className="bg-field px-5 py-8 sm:px-8 sm:py-10">
        <h1 className="text-3xl leading-snug font-bold sm:text-4xl">這一輪做完了</h1>
        <p className="mt-3 text-lg">
          {outbox.waiting > 0 ? waitingText(outbox) : '現在連不上網站，紀錄都存好了。'}
        </p>
        <p className="mt-3">連上後這一頁會自動更新。</p>
        <OfflineReading />
      </section>
    )
  }
  if (isExtra) {
    const isStarted = progress(session) > 0
    return (
      <section className="bg-field px-5 py-8 sm:px-8 sm:py-10">
        <h1 className="text-3xl leading-snug font-bold sm:text-4xl">今天的一輪做完了</h1>
        <p className="mt-3 text-lg">
          {isStarted ? `你多做的這一輪還剩 ${stepsLeft(session)} 步，想做再做。` : '可以休息了，想再學的話也可以。'}
          {outbox.waiting > 0 ? waitingText(outbox) : '現在連不上網站，紀錄會先存在這台裝置，連上後自動儲存。'}
        </p>
        <Button asChild variant="outline" className="mt-7 h-14 w-full text-lg sm:w-56">
          <Link to="/study">{isStarted ? '接著做' : '再做一輪'}</Link>
        </Button>
        <OfflineReading />
      </section>
    )
  }
  return (
    <section className="bg-field px-5 py-8 sm:px-8 sm:py-10">
      <h1 className="text-3xl leading-snug font-bold sm:text-4xl">現在連不上網站，還是可以學</h1>
      <p className="mt-3 text-lg">這一輪還剩 {stepsLeft(session)} 步，大約 {minutesFor(stepsLeft(session))} 分鐘。{outbox.isStorageFull ? waitingText(outbox) : '紀錄先存在這台裝置，連上後會自動儲存。'}</p>
      <Button asChild className="mt-7 h-14 w-full text-lg sm:w-56">
        <Link to="/study">接著學</Link>
      </Button>
    </section>
  )
}

function OfflineReading() {
  return (
    <p className="mt-5">
      <Link to="/book" className="inline-flex min-h-11 items-center font-bold underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        讀短文或查單字
      </Link>
      <br />
      <Link to="/learned" className="inline-flex min-h-11 items-center font-bold underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        看學過的單字
      </Link>
    </p>
  )
}
