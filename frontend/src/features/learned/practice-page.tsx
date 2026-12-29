import type { ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { useLocation, useParams } from 'react-router'
import { QueryState } from '@/components/query-state'
import { fromLearned, learnedWords, useAffixes, useReading, useReadingWords, useSection, type SectionDetail, type StudiedWord } from '@/features/book/api'
import { describePlace, pageLink, pagePath, usePage } from '@/features/book/place'
import { savedIn, useSavedWords, waitingWords } from '@/features/book/saved-words'
import { LeaveLink } from '@/features/study/leave-link'
import { affixQuestions, affixRound } from './affix-practice'
import { useBeyondWords } from './beyond-words'
import { allLearned, chosenWords, firmKey, useLearned, useRelatedTerms } from './api'
import { keptExam, learnedOnce, missedWordIds } from './exam'
import { useExamWords } from './exam-api'
import { readingPath, relatedTermsPath, sectionPath, type Clue } from './kept-practice'
import { listeningKey, listeningWords } from './listening-words'
import { missedUsesKey, wordsMissedBefore } from './missed-uses'
import { mixedUses, mixedUsesKey } from './mixed-uses'
import { PracticeRound } from './practice-round'
import { useSyncedUses } from './synced-uses'
import { relatedTermsOf } from './related-terms'

const onlyClueOf: Record<string, Clue | undefined> = { 'near-synonyms': 'near-synonym', patterns: 'preposition', collocations: 'collocation', 'word-forms': 'word-form', [firmKey]: 'parts' }

type RoundPageProps<T> = { query: UseQueryResult<T, Error>; isReady?: boolean; leaveTo: string; children: (data: T) => ReactNode }

function RoundPage<T>({ query, isReady = true, leaveTo, children }: RoundPageProps<T>) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      {query.isSuccess && isReady ? (
        children(query.data)
      ) : (
        <div className="px-5 py-6">
          <LeaveLink to={leaveTo} />
          <div className="mt-6">
            <QueryState query={query}>{() => null}</QueryState>
          </div>
        </div>
      )}
    </main>
  )
}

function useShowsFinished() {
  const state = useLocation().state as { showsFinished?: boolean } | null
  return state?.showsFinished
}

function useLeaveTo(usual: string) {
  const state = useLocation().state as { from?: string } | null
  return state?.from === fromLearned.from ? '/learned' : usual
}

export function PracticePage() {
  const { words: chosen = '' } = useParams()
  const learned = useLearned()
  const leaveTo = useLeaveTo(chosen === 'week' ? '/calendar' : '/learned')
  return (
    <RoundPage query={learned} leaveTo={leaveTo}>
      {(days) => <PracticeRound key={chosen} chosen={chosen} words={chosenWords(days, chosen)} others={allLearned(days)} leaveTo={leaveTo} onlyClue={onlyClueOf[chosen] ?? null} />}
    </RoundPage>
  )
}

export function RelatedTermsPage() {
  const terms = useRelatedTerms()
  return (
    <RoundPage query={terms} isReady={terms.isFetchedAfterMount} leaveTo="/learned">
      {({ related }) => <PracticeRound chosen="related" words={related} />}
    </RoundPage>
  )
}

export function BeyondWordsPage() {
  const beyond = useBeyondWords()
  return (
    <RoundPage query={beyond} isReady={beyond.isFetchedAfterMount} leaveTo="/learned">
      {({ words }) => <PracticeRound chosen="beyond" words={words} onlyClue="beyond" />}
    </RoundPage>
  )
}

export function AffixPracticePage() {
  const affixes = useAffixes()
  const leaveTo = useLeaveTo('/affixes')
  return (
    <RoundPage query={affixes} isReady={affixes.isFetchedAfterMount} leaveTo={leaveTo}>
      {(listed) => <PracticeRound chosen="affixes" words={affixRound(listed)} others={affixQuestions(listed)} leaveTo={leaveTo} />}
    </RoundPage>
  )
}

export function ExamPracticePage() {
  const words = useExamWords()
  const missed = missedWordIds(keptExam())
  const leaveTo = useLeaveTo('/exam')
  return (
    <RoundPage query={words} leaveTo={leaveTo}>
      {(asked) => <PracticeRound chosen="exam" words={asked.filter(({ id }) => missed.includes(id))} others={learnedOnce(asked)} leaveTo={leaveTo} />}
    </RoundPage>
  )
}

export function ListeningPracticePage() {
  const learned = useLearned()
  const showsFinished = useShowsFinished()
  return (
    <RoundPage query={learned} leaveTo="/learned">
      {(words) => <PracticeRound chosen={listeningKey} words={listeningWords(words, showsFinished)} others={allLearned(words)} onlyClue="heard-sentence" />}
    </RoundPage>
  )
}

export function MixedUsesPage() {
  const learned = useLearned()
  const showsFinished = useShowsFinished()
  return (
    <RoundPage query={learned} leaveTo="/learned">
      {(words) => <PracticeRound chosen={mixedUsesKey} {...mixedUses(words, showsFinished)} onlyClue="mixed-use" />}
    </RoundPage>
  )
}

export function MissedUsesPage() {
  const words = useExamWords()
  const synced = useSyncedUses()
  return (
    <RoundPage query={words} isReady={synced.isFetchedAfterMount} leaveTo="/learned">
      {(asked) => <PracticeRound chosen={missedUsesKey} words={wordsMissedBefore(asked)} onlyClue="missed-use" />}
    </RoundPage>
  )
}

export function SavedWordsPage() {
  const saved = useSavedWords()
  const learned = useLearned()
  return (
    <RoundPage query={saved} isReady={saved.isFetchedAfterMount && !learned.isPending} leaveTo="/learned">
      {(waiting) => <PracticeRound chosen="saved" words={waitingWords(waiting)} others={learned.data && allLearned(learned.data)} />}
    </RoundPage>
  )
}

export function ReadingPracticePage() {
  const { readingId = '' } = useParams()
  const reading = readingPath(readingId)
  const words = useReadingWords(readingId)
  const article = useReading(readingId)
  const saved = useSavedWords()
  const isReady = !article.isPending && saved.isFetchedAfterMount
  return (
    <RoundPage query={words} isReady={isReady} leaveTo={reading}>
      {(used) => <PracticeRound chosen={reading} name={article.data?.title} words={[...learnedFirst(used), ...waitingWords(savedIn(article.data, saved.data))]} leaveTo={reading} />}
    </RoundPage>
  )
}

function learnedFirst(words: StudiedWord[]) {
  const learned = words.filter(({ status }) => status !== 'new')
  return learned.length > 0 ? learned : words
}

export function SectionPracticePage() {
  const { sectionId = '' } = useParams()
  return <SectionRound sectionId={sectionId} chosen={sectionPath(sectionId)} wordsOf={learnedWords} titleOf={({ affix }) => affix} />
}

export function BookPagePracticePage() {
  const { page = '' } = useParams()
  return (
    <RoundPage query={usePage(page)} leaveTo={pageLink(page)}>
      {(found) => <PracticeRound chosen={pagePath(page)} title={describePlace({ kind: 'page', number: Number(page) })} words={learnedWords(found)} leaveTo={pageLink(page)} />}
    </RoundPage>
  )
}

export function SectionRelatedTermsPage() {
  const { sectionId = '' } = useParams()
  return (
    <SectionRound
      sectionId={sectionId}
      chosen={relatedTermsPath(sectionId)}
      wordsOf={(section) => relatedTermsOf(learnedWords(section))}
      titleOf={({ affix }) => `${affix} 的衍生字和同義字`}
    />
  )
}

type SectionRoundProps = { sectionId: string; chosen: string; wordsOf: (section: SectionDetail) => StudiedWord[]; titleOf: (section: SectionDetail) => string }

function SectionRound({ sectionId, chosen, wordsOf, titleOf }: SectionRoundProps) {
  const path = sectionPath(sectionId)
  const section = useSection(sectionId)
  return (
    <RoundPage query={section} leaveTo={path}>
      {(detail) => <PracticeRound chosen={chosen} title={titleOf(detail)} words={wordsOf(detail)} leaveTo={path} />}
    </RoundPage>
  )
}
