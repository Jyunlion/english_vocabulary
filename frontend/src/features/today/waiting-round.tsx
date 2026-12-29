import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { progress, stepsLeft, type Session } from '@/features/study/session'
import { studyDay } from '@/lib/kept-today'
import { useOutbox, waitingText } from '@/lib/outbox'
import { FinishedRound, ToStudy } from './assignment'
import { RoundHero } from './round-hero'
import { UnfinishedStory } from './story-link'
import { TodayPractices } from './today-practices'

export function WaitingRound({ session }: { session: Session }) {
  return <SessionHero session={session} />
}

function SessionHero({ session, title, children }: { session: Session; title?: string; children?: ReactNode }) {
  const newWords = session.pending.filter(({ mode }) => mode === 'learn').length
  return (
    <RoundHero opening={title} reviews={session.pending.length - newWords} newWords={newWords} steps={stepsLeft(session)} done={session.learned + session.recalled + session.known}>
      {children}
    </RoundHero>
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
  const saved = outbox.waiting > 0 || outbox.isStorageFull ? waitingText(outbox) : '現在連不上網站，紀錄會存在這台裝置，連上後自動儲存。'
  if (session.pending.length === 0) {
    return (
      <FinishedRound title="這一輪做完了">
        <p>{saved}</p>
        <OfflineReading />
      </FinishedRound>
    )
  }
  if (isExtra) {
    const isStarted = progress(session) > 0
    return (
      <FinishedRound title="今天的一輪做完了">
        <p>{saved}</p>
        <div className="pt-4">
          <ToStudy>{isStarted ? `接著做剩下的 ${stepsLeft(session)} 步` : '再做一輪'}</ToStudy>
        </div>
        <OfflineReading />
      </FinishedRound>
    )
  }
  return (
    <SessionHero session={session} title="現在連不上網站，還是可以學">
      <p>{saved}</p>
    </SessionHero>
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
