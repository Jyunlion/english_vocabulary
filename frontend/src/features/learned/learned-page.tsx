import { useEffect, useRef, type ReactNode } from 'react'
import { ArrowLeftRight, ChevronRight, CircleX, ClipboardCheck, Headphones, History, ListChecks, PenLine, RotateCcw, X } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { NothingLearned } from '@/components/empty-state'
import { QueryState } from '@/components/query-state'
import { RowLink } from '@/components/row-link'
import { Steady } from '@/components/steady'
import { Button } from '@/components/ui/button'
import { fromLearned, useAffixes, useReadings, type StudiedWord } from '@/features/book/api'
import { useSavedWords, useSaveWord, type SavedWord } from '@/features/book/saved-words'
import { SharedStory } from '@/features/book/shared-story'
import { WordItem } from '@/features/book/word-item'
import { allMeanings, relationText } from '@/lib/book'
import { keptSummary, useSummary } from '@/lib/summary'
import { useClipPlayer } from '@/lib/use-clip-player'
import { firmKey, useRelatedTerms, useLearned, type Learned } from './api'
import { useBeyondWords } from './beyond-words'
import { affixRound, waitingAffixes } from './affix-practice'
import { dayLabel, shortDayLabel } from './day-label'
import { listeningPath } from './kept-practice'
import { canListen } from './clips'
import { examSize, keptExam, startsAnew } from './exam'
import { listeningCount, listeningKey } from './listening-words'
import { useExamResults, useExamWords } from './exam-api'
import { missedKindsOf, missedUseCount, missedUsesKey, wordsMissedBefore } from './missed-uses'
import { canMixUses, mixedSize, mixedUsesKey } from './mixed-uses'
import { challengesPlace, LockedPractice, PracticeDays, PracticeLink, RepairTiles, ChangeTiles, TileGrid, TileGroup, type ChangeTile, type PracticeDay, type PracticeSet, type RepairTile } from './practice-tiles'
import { RecommendedPractice, WithRecommended } from './recommended-practice'
import { useSyncedUses } from './synced-uses'
import { keepTileCounts, readyTiles } from './kept-tiles'
import { LearnedFrame } from './learned-frame'
import { UpcomingReviews } from './recall-summary'
import { rememberedShare } from './remembered-share'

type Player = ReturnType<typeof useClipPlayer>

const nothingLearned: Partial<Learned> = {}

export function LearnedPage() {
  const player = useClipPlayer()
  const learned = useLearned()
  const { data: summary = keptSummary() } = useSummary()
  const hasLearned = summary?.learnedCount !== 0
  const loading = [learned, useSavedWords(), useRelatedTerms(), useAffixes(), useBeyondWords()]
  const recommending = [useReadings(), useExamResults((summary?.learnedCount ?? 0) >= examSize)]
  const { again, others } = usePracticeTiles(learned.data ?? nothingLearned, player)
  const isLoaded = !loading.some(({ isPending }) => isPending)
  const share = learned.data && learned.data.days.length > 0 ? rememberedShare(learned.data.recall) : null
  return (
    <>
      <div className="-mt-1 mb-6 lg:mt-0 lg:mb-5 flex min-h-11 flex-wrap items-center justify-between gap-x-4">
        <h1 className="text-3xl font-bold lg:leading-12">練習</h1>
        {share !== null && (
          <Link to="/calendar" state={{ opensRecall: true }} className="-mr-1 flex min-h-11 items-center gap-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50">
            30 天記得 <span className="font-bold text-foreground tabular-nums">{share}%</span>
            <ChevronRight aria-hidden className="size-5 shrink-0" />
          </Link>
        )}
      </div>
      <Steady until={[...loading, ...recommending]} frame={hasLearned && <LearnedFrame />}>
        <QueryState query={learned} frame={hasLearned && <LearnedFrame />}>
          {(data) => {
            const { today, days, upcoming } = data
            if (days.length === 0) {
              const saved = again.filter(({ practice }) => practice === 'saved')
              return (
                <>
                  <div className="mb-10">
                    <NothingLearned hasWords={summary?.wordCount !== 0}>還沒有學過的單字</NothingLearned>
                  </div>
                  {summary?.knownCount ? <RowLink to="/book" Icon={ListChecks} className="mb-10 border-t">早就會的 {summary.knownCount} 個在全書</RowLink> : null}
                  <TileGroup title="再練一次" tiles={saved} Tiles={RepairTiles} widths={[3]} />
                </>
              )
            }
            const recent = days.map(({ date, words }): PracticeDay => ({ practice: date, title: dayLabel(date, today), shortTitle: shortDayLabel(date, today), count: words.length, hasSound: canListen(words), items: wordItems(words, player) }))
            const [latest] = recent
            const titles = Object.fromEntries([...again, ...others, ...recent.map((day) => ({ ...day, title: `${day.title}學的` })), { practice: 'recent', title: '最近學的' }, { practice: 'exam', title: '小考答錯的' }].map(({ practice, title }) => [practice, title]))
            const fallback = { name: latest.practice, lead: titles[latest.practice], action: `練習 ${latest.count} 個`, to: `/practice/${latest.practice}` }
            const recentCount = days.length > 1 && canListen(days.flatMap(({ words }) => words)) ? days.reduce((sum, { words }) => sum + words.length, 0) : 0
            const kinds = { isLoaded, again, others, learnedCount: summary?.learnedCount, recentCount }
            return (
              <div className="lg:grid lg:grid-cols-5 lg:items-start lg:gap-x-10 xl:gap-x-14">
                {summary ? (
                  <WithRecommended summary={summary} titles={titles} fallback={fallback}>
                    {(offer) => (
                      <>
                        <div className={again.length > 0 ? 'lg:sticky lg:top-8 lg:col-span-2' : 'lg:col-span-full'}>
                          <RecommendedPractice offer={offer} />
                        </div>
                        <AllKinds {...kinds} recommended={offer?.name} />
                      </>
                    )}
                  </WithRecommended>
                ) : (
                  <AllKinds {...kinds} />
                )}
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

type AllKindsProps = { isLoaded: boolean; again: RepairTile[]; others: ChangeTile[]; learnedCount?: number; recentCount: number; recommended?: string }

function AllKinds({ isLoaded, again, others, learnedCount, recentCount, recommended }: AllKindsProps) {
  const state = useLocation().state as { opensKinds?: boolean } | null
  const place = useRef<HTMLDivElement>(null)
  const [againCount, otherCount] = [again, others].map((tiles) => readyTiles<PracticeSet>(tiles, recommended).length)
  useEffect(() => {
    if (state?.opensKinds && isLoaded) place.current?.firstElementChild?.scrollIntoView?.({ block: 'start' })
  }, [state?.opensKinds, isLoaded])
  useEffect(() => {
    if (isLoaded) keepTileCounts({ again: againCount, others: otherCount })
  }, [isLoaded, againCount, otherCount])
  return (
    <div ref={place} className="lg:contents *:first:scroll-mt-4">
      <TileGroup title="再練一次" tiles={again} recommended={recommended} Tiles={RepairTiles} widths={[3, 2]} className="lg:col-span-3" />
      <Challenges learnedCount={recommended === 'exam' ? undefined : learnedCount} recentCount={recommended === recentPath ? 0 : recentCount} />
      <TileGroup title="換個考法" tiles={others} recommended={recommended} Tiles={ChangeTiles} wideWidths={[5, 4, 3]} className="lg:col-span-full" />
    </div>
  )
}

const recentPath = listeningPath('recent')

function Challenges({ learnedCount, recentCount }: { learnedCount?: number; recentCount: number }) {
  const count = Number(learnedCount !== undefined) + Number(recentCount > 0)
  if (count === 0) return null
  const isStarted = keptExam()?.submitted === false
  return (
    <TileGrid count={count} widths={[2]} className={challengesPlace}>
      {learnedCount !== undefined && (learnedCount < examSize ? (
        <LockedPractice title="小考" done={learnedCount} total={examSize} />
      ) : (
        <PracticeLink to="/exam" state={startsAnew} sign={ClipboardCheck} title={isStarted ? '接著小考' : '小考'} spoken={`${examSize} 題`} figure={isStarted ? undefined : examSize} isStarted={isStarted} />
      ))}
      {recentCount > 0 && <PracticeLink to={recentPath} sign={Headphones} title="連續播放" spoken={`最近學的 ${recentCount} 個`} figure={recentCount} />}
    </TileGrid>
  )
}

function wordItems(words: StudiedWord[], player: Player) {
  return words.map((word) => <WordItem key={word.id} word={word} player={player} />)
}

function usePracticeTiles(learned: Partial<Learned>, player: Player): { again: RepairTile[]; others: ChangeTile[] } {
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

  const again: RepairTile[] = [
    { practice: 'forgotten', title: '常忘記的', sign: RotateCcw, count: oftenForgotten.length, hasSound: canListen(oftenForgotten), items: oftenForgotten.map((word) => <WordItem key={word.id} word={word} note={`有 ${word.times} 天忘過`} player={player} />) },
    { practice: 'week', title: '7 天內忘過的', sign: History, count: forgottenLately.length, hasSound: canListen(forgottenLately), extra: <SharedStory words={forgottenLately} label="一篇用到這裡的" origin={fromLearned} />, items: wordItems(forgottenLately, player) },
    { practice: 'lookalikes', title: '容易搞混的', sign: ArrowLeftRight, count: lookalikes.length, hasSound: canListen(lookalikes), items: lookalikes.map((word) => <WordItem key={word.id} word={word} note={`像 ${word.looksLike}`} player={player} />) },
    { practice: missedUsesKey, title: '上次答錯的', sign: CircleX, count: missedUses, extra: <MissedWords /> },
    { practice: 'saved', title: '自己收的單字', sign: PenLine, count: saved.length, practiceCount: waitingSaved, practiceLabel: `${waitingSaved < saved.length ? '練習還沒記得的' : '練習這'} ${waitingSaved} 個`, items: saved.map((word) => <SavedItem key={word.id} word={word} onRemove={() => remove(word.term)} />) },
  ]
  const others: ChangeTile[] = [
    { practice: mixedUsesKey, title: '混著考', sketch: 'mixed', count: hasLearned && canMixUses(learned as Learned) ? mixedSize : 0 },
    { practice: 'word-forms', title: '選詞性', sketch: 'wordForm', count: wordForms.length, items: wordItems(wordForms, player) },
    { practice: 'patterns', title: '選介系詞', sketch: 'preposition', count: patterns.length, items: wordItems(patterns, player) },
    { practice: 'collocations', title: '選搭配', sketch: 'collocation', count: collocations.length, items: wordItems(collocations, player) },
    { practice: 'near-synonyms', title: '意思相近的', sketch: 'nearSynonym', count: nearSynonyms.length, hasSound: canListen(nearSynonyms), items: nearSynonyms.map((word) => <WordItem key={word.id} word={word} note={`和 ${word.nearSynonym?.others.map(({ headword }) => headword).join('、')} 相近`} player={player} />) },
    { practice: listeningKey, title: '聽句子', sketch: 'listening', count: hasLearned ? listeningCount(learned as Learned) : 0 },
    { practice: firmKey, title: '看中文想英文', sketch: 'recall', count: firmWords.length },
    { practice: 'related', title: '衍生、同義字', sketch: 'related', count: terms?.waiting ?? 0, practiceCount: related.length, items: related.map(({ id, headword, senses, relatedTo }) => <PlainItem key={id} term={headword} meaning={allMeanings(senses)} note={relatedTo && <>{relationText[relatedTo.relation]} <span lang="en">{relatedTo.headword}</span></>} />) },
    { practice: 'affixes', title: '字首字根', sketch: 'affix', count: round.length > 0 ? waitingAffixes(affixes).length : 0, practiceCount: round.length, items: round.map(({ id, headword, senses }) => <PlainItem key={id} term={headword} meaning={allMeanings(senses)} />) },
    { practice: 'beyond', title: '猜書外的字', sketch: 'beyond', count: beyond?.words.length ?? 0 },
  ]
  const isThere = ({ count }: PracticeSet) => count > 0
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
        <X aria-hidden />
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
