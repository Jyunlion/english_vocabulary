import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { BackLink } from '@/components/back-link'
import { KeptDetails } from '@/components/kept-details'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { fromLearned, useAffixes } from '@/features/book/api'
import { useSavedWords, useSaveWord } from '@/features/book/saved-words'
import { SharedStory } from '@/features/book/shared-story'
import { WordItem } from '@/features/book/word-item'
import { allMeanings, relationText } from '@/lib/book'
import { keptSummary, useSummary } from '@/lib/summary'
import { isPreparingExam } from '@/lib/target-date'
import { useClipPlayer } from '@/lib/use-clip-player'
import { describeForgottenLately, firmKey, useRelatedTerms, useLearned } from './api'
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
              <p className="mb-6">{summary?.knownCount ? `還沒有學新的單字。早就會的 ${summary.knownCount} 個可以在「全書」找。` : '還沒有學過的單字。'}</p>
              <SavedWords />
            </>
          ) : (
            <>
              <RecallShare recall={recall} recallBefore={recallBefore} longRecall={longRecall} firmCount={firmCount} firstWeek={firstWeek} />
              {summary && summary.learnedCount >= examSize && (
                <Button asChild variant="outline" className="mr-3 mb-8 h-auto min-h-12 py-2 text-base whitespace-normal">
                  <Link to="/exam">{isExamStarted ? '接著小考' : `小考 ${examSize} 題`}</Link>
                </Button>
              )}
              {days.length > 1 && canListen(days.flatMap(({ words }) => words)) && (
                <Button asChild variant="outline" className="mb-8 h-auto min-h-12 py-2 text-base whitespace-normal">
                  <Link to={listeningPath('recent')}>連續播放最近學的 {days.reduce((sum, { words }) => sum + words.length, 0)} 個</Link>
                </Button>
              )}
              {oftenForgotten.length + forgottenLately.length + lookalikes.length + nearSynonyms.length + patterns.length + collocations.length + wordForms.length > 0 && <h2 className="mb-3 text-xl font-bold">想多練一點</h2>}
              <div className="border-t">
                {oftenForgotten.length > 0 && (
                  <Fold
                    title="常忘記的"
                    count={oftenForgotten.length}
                    practice="forgotten"
                    hasSound={canListen(oftenForgotten)}
                    hint="在兩天以上忘過，還沒記牢的。"
                  >
                    {oftenForgotten.map((word) => (
                      <WordItem key={word.id} word={word} note={`有 ${word.times} 天忘過`} player={player} />
                    ))}
                  </Fold>
                )}
                {forgottenLately.length > 0 && (
                  <Fold title="最近 7 天忘過的" count={forgottenLately.length} practice="week" hasSound={canListen(forgottenLately)} hint={describeForgottenLately({ forgottenLately, forgottenLatelyCount })} extra={<SharedStory words={forgottenLately} label="在短文裡再遇到" origin={fromLearned} className="ml-4" />}>
                    {forgottenLately.map((word) => (
                      <WordItem key={word.id} word={word} player={player} />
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
                <SavedWords />
                <MissedUses />
                <MoreKinds isPreparing={summary ? isPreparingExam(summary) : false} hasMore={nearSynonyms.length + wordForms.length + patterns.length + collocations.length + firmWords.length > 0}>
                  <MixedUses />
                  {firmWords.length > 0 && (
                    <Fold title="看中文想英文" count={firmWords.length} practice={firmKey} hasSound={false} hint="已經記牢的單字，要說、要寫的時候想得出來嗎？每天換一批。" />
                  )}
                  {nearSynonyms.length > 0 && (
                    <Fold title="意思相近的" count={nearSynonyms.length} practice="near-synonyms" hasSound={canListen(nearSynonyms)} hint="中文意思很像，用的時候卻不能互換。看句子，選出對的那一個。">
                      {nearSynonyms.map((word) => (
                        <WordItem key={word.id} word={word} note={`和 ${word.nearSynonym?.others.map(({ headword }) => headword).join('、')} 相近`} player={player} />
                      ))}
                    </Fold>
                  )}
                  <ListeningPractice />
                  {wordForms.length > 0 && (
                    <Fold title="選詞性" count={wordForms.length} practice="word-forms" hasSound={false} hint="同一個字的動詞、名詞、形容詞、副詞，選一個填進句子。從最近複習過的單字出題。">
                      {wordForms.map((word) => (
                        <WordItem key={word.id} word={word} player={player} />
                      ))}
                    </Fold>
                  )}
                  {patterns.length > 0 && (
                    <Fold title="選介系詞" count={patterns.length} practice="patterns" hasSound={false} hint="單字後面該接哪個介系詞。從最近複習過的單字出題。">
                      {patterns.map((word) => (
                        <WordItem key={word.id} word={word} player={player} />
                      ))}
                    </Fold>
                  )}
                  {collocations.length > 0 && (
                    <Fold title="選搭配" count={collocations.length} practice="collocations" hasSound={false} hint="單字常和哪個字一起用。從最近複習過的單字出題。">
                      {collocations.map((word) => (
                        <WordItem key={word.id} word={word} player={player} />
                      ))}
                    </Fold>
                  )}
                  <RelatedTerms />
                  <LearnedAffixes />
                  <BeyondWords />
                </MoreKinds>
                <h2 className="mt-10 border-b pb-3 text-xl font-bold">照學的日子</h2>
                {days.map(({ date, words }, index) => (
                  <Fold key={date} title={dayLabel(date, today)} count={words.length} startsOpen={index === 0 && summary?.notIntroduced !== 0} practice={date} hasSound={canListen(words)}>
                    {words.map((word) => (
                      <WordItem key={word.id} word={word} player={player} />
                    ))}
                  </Fold>
                ))}
                <UpcomingReviews upcoming={upcoming} today={today} isLearning={summary?.notIntroduced !== 0} />
                <p className="mt-6 text-muted-foreground">只列出最近 7 個有學新單字的日子。更早的{summary?.knownCount ? '和早就會的' : '單字'}可以在「全書」找。</p>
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
    <Fold title="自己收的單字" count={words.length} practice="saved" practiceCount={waiting} hasSound={false} hint="讀文章時點一個字，按「加入練習」就會放在這裡。記得的過一個月再問一次。">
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
      hint="前幾天選詞性、介系詞、搭配、意思相近的單字或聽句子時答錯的，再考一次。"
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
  if (!hasMore && !terms?.related.length && !terms?.remembered && !beyond?.words.length && affixRound(affixes).length === 0) return null
  return (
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
      <p className="mb-4 ml-4">{isPreparing ? '考試常考單字怎麼用，有時間就從「混著考」開始。沒練也不影響每天的份。' : '考的是單字怎麼用，或想換口味時打開。沒練也不影響每天的份。'}</p>
      <UseStandings className="mb-4 ml-4" />
      {terms && terms.remembered > 0 && (
        <p className="mb-4 ml-4">
          衍生字和同義字記得 {terms.remembered} 個，整本書有 {terms.size.derivatives + terms.size.synonyms} 個。
        </p>
      )}
      <div className="ml-4 border-t">{children}</div>
    </KeptDetails>
  )
}

function MixedUses() {
  const { data } = useLearned()
  if (!data || !canMixUses(data)) return null
  return <Fold title="混著考" count={mixedSize} practice={mixedUsesKey} hasSound={false} hint="詞性、介系詞、搭配、意思相近的混在一起，最近錯得多的多出幾題。" />
}

function ListeningPractice() {
  const { data } = useLearned()
  const count = data ? listeningCount(data) : 0
  if (count === 0) return null
  return <Fold title="聽句子" count={count} practice={listeningKey} hasSound={false} hint="聽一句例句，選出聽到的單字。從最近學的和常忘記的單字出題，要開聲音。" />
}

function BeyondWords() {
  const { data } = useBeyondWords()
  if (!data || data.words.length === 0) return null
  return <Fold title="猜書外的字" count={data.words.length} practice="beyond" hasSound={false} hint={`書裡沒有的字，用你學過的字首字根就猜得出意思。${data.guessed > 0 ? `已經猜對 ${data.guessed} 個。` : ''}${data.waiting > data.words.length ? `目前有 ${data.waiting} 個猜得出來，先猜這些。` : '學得越多，猜得出來的越多。'}`} />
}

function RelatedTerms() {
  const { data } = useRelatedTerms()
  if (!data || data.related.length === 0) return null
  const { related: words, waiting } = data
  return (
    <Fold title="衍生字和同義字" count={words.length} practice="related" hasSound={false} hint={`寫在學過的單字說明裡，還沒記得或該再問一次的${waiting > words.length ? `有 ${waiting} 個，先練這些` : '都在這裡'}。`}>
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
  const waiting = waitingAffixes(data).length
  if (round.length === 0) return null
  return (
    <Fold title="字首字根" count={round.length} practice="affixes" hasSound={false} hint={`學過的單字用到的，還沒記得或該再問一次的${waiting > round.length ? `有 ${waiting} 個，先練這些` : '都在這裡'}。`}>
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

type FoldProps = { title: string; count: number; practiceCount?: number; startsOpen?: boolean; practice: string; hasSound: boolean; hint?: string; extra?: ReactNode; children?: ReactNode[] }

function Fold({ title, count, practiceCount = count, startsOpen = false, practice, hasSound, hint, extra, children = [] }: FoldProps) {
  const left = practiceLeft(practice)
  return (
    <KeptDetails
      name={practice}
      startsOpen={startsOpen}
      className="group/fold border-b"
      summary={
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <h3 className="flex-1 text-lg group-open/fold:font-bold">{title}</h3>
          <span className="text-muted-foreground">{count} 個</span>
          <ChevronDown aria-hidden className="size-5 shrink-0 group-open/fold:rotate-180" />
        </summary>
      }
    >
      <div className="mb-4 ml-4 flex flex-wrap gap-3">
        {practiceCount > 0 && (
          <Button asChild variant="outline" className="h-12 text-base">
            <Link to={`/practice/${practice}`}>{left > 0 ? `接著練，還剩 ${left} 個` : `練習這 ${practiceCount} 個`}</Link>
          </Button>
        )}
        {hasSound && (
          <Button asChild variant="outline" className="h-12 text-base">
            <Link to={listeningPath(practice)}>連續播放</Link>
          </Button>
        )}
      </div>
      {hint && <p className="mb-4 ml-4">{hint}</p>}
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
  )
}
