import { useEffect, useRef, type ReactNode } from 'react'
import { ArrowLeftRight, ChevronRight, CircleX, ClipboardCheck, Compass, Dices, Ear, EqualApproximately, GitFork, Headphones, History, Languages, Link2, ListChecks, LockKeyhole, PenLine, Puzzle, RotateCcw } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { NothingLearned } from '@/components/empty-state'
import { ProgressFigure } from '@/components/progress-figure'
import { QueryState } from '@/components/query-state'
import { RowLink } from '@/components/row-link'
import { Steady } from '@/components/steady'
import { Button } from '@/components/ui/button'
import { fromLearned, useAffixes, type StudiedWord } from '@/features/book/api'
import { useSavedWords, useSaveWord, type SavedWord } from '@/features/book/saved-words'
import { SharedStory } from '@/features/book/shared-story'
import { WordItem } from '@/features/book/word-item'
import { allMeanings, relationText } from '@/lib/book'
import { keptSummary, useSummary } from '@/lib/summary'
import { useClipPlayer } from '@/lib/use-clip-player'
import { cn } from '@/lib/utils'
import { firmKey, useRelatedTerms, useLearned, type Learned } from './api'
import { useBeyondWords } from './beyond-words'
import { affixRound, waitingAffixes } from './affix-practice'
import { dayLabel, shortDayLabel } from './day-label'
import { listeningPath } from './kept-practice'
import { canListen } from './clips'
import { examSize, keptExam } from './exam'
import { listeningCount, listeningKey } from './listening-words'
import { useExamWords } from './exam-api'
import { missedKindsOf, missedUseCount, missedUsesKey, wordsMissedBefore } from './missed-uses'
import { canMixUses, mixedSize, mixedUsesKey } from './mixed-uses'
import { PracticeDays, PracticeTiles, type PracticeDay, type PracticeTile } from './practice-tiles'
import { RecommendedPractice } from './recommended-practice'
import { useSyncedUses } from './synced-uses'
import { LearnedFrame } from './learned-frame'
import { UpcomingReviews } from './recall-summary'
import { rememberedShare } from './remembered-share'
import { useSamples } from './use-samples'

type Player = ReturnType<typeof useClipPlayer>

const nothingLearned: Partial<Learned> = {}

export function LearnedPage() {
  const player = useClipPlayer()
  const learned = useLearned()
  const { data: summary = keptSummary() } = useSummary()
  const hasLearned = summary?.learnedCount !== 0
  const loading = [learned, useSavedWords(), useRelatedTerms(), useAffixes(), useBeyondWords()]
  const { again, others } = usePracticeTiles(learned.data ?? nothingLearned, player)
  const share = learned.data && learned.data.days.length > 0 ? rememberedShare(learned.data.recall) : null
  return (
    <>
      <div className="mb-5 flex min-h-11 flex-wrap items-center justify-between gap-x-4">
        <h1 className="text-3xl font-bold lg:leading-12">練習</h1>
        {share !== null && (
          <Link to="/calendar" className="-mr-1 flex min-h-11 items-center gap-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50">
            30 天記得 <span className="font-bold text-foreground tabular-nums">{share}%</span>
            <ChevronRight aria-hidden className="size-5 shrink-0" />
          </Link>
        )}
      </div>
      <Steady until={loading} frame={hasLearned && <LearnedFrame />}>
        <QueryState query={learned} frame={hasLearned && <LearnedFrame />}>
          {(data) => {
            const { today, days, upcoming } = data
            if (days.length === 0) {
              return (
                <>
                  <div className="mb-10">
                    <NothingLearned hasWords={summary?.wordCount !== 0}>還沒有學過的單字</NothingLearned>
                  </div>
                  {summary?.knownCount ? <RowLink to="/book" Icon={ListChecks} className="mb-10 border-t">早就會的 {summary.knownCount} 個在全書</RowLink> : null}
                  <TileGroup title="再練一次" tiles={again.filter(({ practice }) => practice === 'saved')} inRow={3} />
                </>
              )
            }
            const recent = days.map(({ date, words }): PracticeDay => ({ practice: date, title: dayLabel(date, today), shortTitle: shortDayLabel(date, today), count: words.length, hasSound: canListen(words), items: wordItems(words, player) }))
            const [latest] = recent
            const titles = Object.fromEntries([...again, ...others, ...recent.map((day) => ({ ...day, title: `${day.title}學的` })), { practice: 'recent', title: '最近學的' }, { practice: 'exam', title: '小考答錯的' }].map(({ practice, title }) => [practice, title]))
            return (
              <div className="lg:grid lg:grid-cols-5 lg:items-start lg:gap-x-10 xl:gap-x-14">
                {summary && <div className={again.length > 0 ? 'lg:sticky lg:top-8 lg:col-span-2' : 'lg:col-span-full'}><RecommendedPractice summary={summary} titles={titles} fallback={{ name: latest.practice, lead: titles[latest.practice], action: `練習 ${latest.count} 個`, to: `/practice/${latest.practice}` }} /></div>}
                <AllKinds isLoaded={!loading.some(({ isPending }) => isPending)}>
                  <TileGroup title="再練一次" tiles={again} inRow={Math.min(5, Math.max(3, again.length))} className="lg:col-span-3" />
                  <TileGroup title="換個考法" tiles={others} inRow={5} className="lg:col-span-full" />
                </AllKinds>
                <div className="mb-7 grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] pr-px pb-px empty:hidden lg:col-span-full">
                  {summary && <Exam learnedCount={summary.learnedCount} />}
                  {days.length > 1 && canListen(days.flatMap(({ words }) => words)) && (
                    <BoxLink to={listeningPath('recent')} Icon={Headphones}>
                      連續播放最近學的 {days.reduce((sum, { words }) => sum + words.length, 0)} 個
                    </BoxLink>
                  )}
                </div>
                <div className="lg:col-span-3">
                  <div className="flex flex-wrap items-center justify-between gap-x-4">
                    <h2 className="text-xl font-bold">最近學的</h2>
                    <Link to="/book" className="-mr-1 flex min-h-11 items-center gap-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50">
                      更早的在全書
                      <ChevronRight aria-hidden className="size-5 shrink-0" />
                    </Link>
                  </div>
                  <div className="mt-1 mb-4">
                    <PracticeDays days={recent} />
                  </div>
                </div>
                <div className="lg:col-span-2"><UpcomingReviews upcoming={upcoming} today={today} /></div>
                {player.failure && (
                  <p role="alert" className="lg:col-span-full sticky bottom-(--bottom-nav,0px) bg-background py-4 text-destructive">
                    {player.failure}
                  </p>
                )}
              </div>
            )
          }}
        </QueryState>
      </Steady>
    </>
  )
}

function BoxLink({ to, Icon, children }: { to: string; Icon: typeof Headphones; children: ReactNode }) {
  return (
    <Link to={to} className="-mr-px -mb-px flex min-h-14 items-center gap-2.5 border px-3 py-2 leading-snug outline-none hover:z-10 hover:border-foreground focus-visible:z-20 focus-visible:ring-[3px] focus-visible:ring-ring/50">
      <Icon aria-hidden className="size-5 shrink-0" />
      <span className="flex-1">{children}</span>
    </Link>
  )
}

function Exam({ learnedCount }: { learnedCount: number }) {
  if (learnedCount >= examSize) {
    return (
      <BoxLink to="/exam" Icon={ClipboardCheck}>
        {keptExam()?.submitted === false ? '接著小考' : `小考 ${examSize} 題`}
      </BoxLink>
    )
  }
  return (
    <p className="-mr-px -mb-px flex min-h-14 items-center gap-2.5 border border-dashed px-3 py-2 leading-snug text-muted-foreground">
      <LockKeyhole aria-hidden className="size-5 shrink-0" />
      <span className="flex-1">學滿 {examSize} 個，開放小考</span>
      <ProgressFigure spoken={`學過 ${learnedCount} 個`} done={learnedCount} total={examSize} />
    </p>
  )
}

function TileGroup({ title, tiles, inRow, className }: { title: string; tiles: PracticeTile[]; inRow: number; className?: string }) {
  if (tiles.length === 0) return null
  return (
    <section className={cn('mb-5', className)}>
      <h2 className="mb-2 text-lg leading-snug font-bold">{title}</h2>
      <PracticeTiles name={title} tiles={tiles} inRow={inRow} />
    </section>
  )
}

function AllKinds({ isLoaded, children }: { isLoaded: boolean; children: ReactNode }) {
  const state = useLocation().state as { opensKinds?: boolean } | null
  const place = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (state?.opensKinds && isLoaded) place.current?.firstElementChild?.scrollIntoView?.({ block: 'start' })
  }, [state?.opensKinds, isLoaded])
  return (
    <div ref={place} className="lg:contents *:first:scroll-mt-4">
      {children}
    </div>
  )
}

function wordItems(words: StudiedWord[], player: Player) {
  return words.map((word) => <WordItem key={word.id} word={word} player={player} />)
}

function usePracticeTiles(learned: Partial<Learned>, player: Player): { again: PracticeTile[]; others: PracticeTile[] } {
  const { data: saved = [] } = useSavedWords()
  const { remove } = useSaveWord()
  useSyncedUses()
  const { data: terms } = useRelatedTerms()
  const { data: affixes = [] } = useAffixes()
  const { data: beyond } = useBeyondWords()
  const { oftenForgotten = [], forgottenLately = [], lookalikes = [], nearSynonyms = [], patterns = [], collocations = [], wordForms = [], firmWords = [] } = learned
  const waitingSaved = saved.filter(({ isWaiting }) => isWaiting).length
  const missedUses = missedUseCount()
  const hasLearned = learned.days !== undefined
  const round = affixRound(affixes)
  const related = terms?.related ?? []

  const again: PracticeTile[] = [
    { practice: 'forgotten', title: '常忘記的', sign: RotateCcw, count: oftenForgotten.length, hasSound: canListen(oftenForgotten), items: oftenForgotten.map((word) => <WordItem key={word.id} word={word} note={`有 ${word.times} 天忘過`} player={player} />) },
    { practice: 'week', title: '7 天內忘過的', sign: History, count: forgottenLately.length, hasSound: canListen(forgottenLately), extra: <SharedStory words={forgottenLately} label="一篇用到這裡的" origin={fromLearned} />, items: wordItems(forgottenLately, player) },
    { practice: 'lookalikes', title: '容易搞混的', sign: ArrowLeftRight, count: lookalikes.length, hasSound: canListen(lookalikes), items: lookalikes.map((word) => <WordItem key={word.id} word={word} note={`像 ${word.looksLike}`} player={player} />) },
    { practice: missedUsesKey, title: '上次答錯的', sign: CircleX, count: missedUses, extra: <MissedWords /> },
    { practice: 'saved', title: '自己收的單字', sign: PenLine, count: saved.length, practiceCount: waitingSaved, practiceLabel: `${waitingSaved < saved.length ? '練習還沒記得的' : '練習這'} ${waitingSaved} 個`, items: saved.map((word) => <SavedItem key={word.id} word={word} onRemove={() => remove(word.term)} />) },
  ]
  const others: PracticeTile[] = [
    { practice: mixedUsesKey, title: '混著考', sign: Dices, count: hasLearned && canMixUses(learned as Learned) ? mixedSize : 0 },
    { practice: 'word-forms', title: '選詞性', sign: 'n. v.', sample: useSamples['word-form'], count: wordForms.length, items: wordItems(wordForms, player) },
    { practice: 'patterns', title: '選介系詞', sign: 'in on', sample: useSamples.preposition, count: patterns.length, items: wordItems(patterns, player) },
    { practice: 'collocations', title: '選搭配', sign: Link2, sample: useSamples.collocation, count: collocations.length, items: wordItems(collocations, player) },
    { practice: 'near-synonyms', title: '意思相近的', sign: EqualApproximately, count: nearSynonyms.length, hasSound: canListen(nearSynonyms), items: nearSynonyms.map((word) => <WordItem key={word.id} word={word} note={`和 ${word.nearSynonym?.others.map(({ headword }) => headword).join('、')} 相近`} player={player} />) },
    { practice: listeningKey, title: '聽句子', sign: Ear, count: hasLearned ? listeningCount(learned as Learned) : 0 },
    { practice: firmKey, title: '看中文想英文', sign: Languages, count: firmWords.length },
    { practice: 'related', title: '衍生、同義字', sign: GitFork, count: terms?.waiting ?? 0, practiceCount: related.length, items: related.map(({ id, headword, senses, relatedTo }) => <PlainItem key={id} term={headword} meaning={allMeanings(senses)} note={relatedTo && <>{relationText[relatedTo.relation]} <span lang="en">{relatedTo.headword}</span></>} />) },
    { practice: 'affixes', title: '字首字根', sign: Puzzle, count: round.length > 0 ? waitingAffixes(affixes).length : 0, practiceCount: round.length, items: round.map(({ id, headword, senses }) => <PlainItem key={id} term={headword} meaning={allMeanings(senses)} />) },
    { practice: 'beyond', title: '猜書外的字', sign: Compass, count: beyond?.words.length ?? 0 },
  ]
  const isThere = ({ count }: PracticeTile) => count > 0
  return { again: again.filter(isThere), others: others.filter(isThere) }
}

function PlainItem({ term, meaning, note }: { term: string; meaning: string; note?: ReactNode }) {
  return (
    <p className="py-3">
      <span lang="en" className="mr-3 text-lg font-bold break-words">
        {term}
      </span>
      {meaning}
      {note && <span className="block text-muted-foreground">{note}</span>}
    </p>
  )
}

function SavedItem({ word: { term, meaning, sentence, isWaiting }, onRemove }: { word: SavedWord; onRemove: () => void }) {
  return (
    <div className="flex items-start gap-3 py-3">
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
      <Button variant="ghost" className="-mr-2 h-11 shrink-0 text-base text-muted-foreground" aria-label={`不收了，${term}`} onClick={onRemove}>
        不收了
      </Button>
    </div>
  )
}

function MissedWords() {
  const { data = [] } = useExamWords()
  const player = useClipPlayer()
  const words = wordsMissedBefore(data)
  if (words.length === 0) return null
  return (
    <ul className="border-t">
      {words.map((word) => (
        <li key={word.id} className="border-b last:border-b-0">
          <WordItem word={word} note={`答錯的是${missedKindsOf(word).join('、')}`} player={player} />
        </li>
      ))}
    </ul>
  )
}
