import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useLocation, useParams } from 'react-router'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { Card, type Choice } from '@/features/study/card'
import { LeaveLink } from '@/features/study/leave-link'
import { RoundHeader } from '@/features/study/round-header'
import { fromToday, learnedWords, rememberedAffixPath, useAffixes, useReading, useReadingWords, useSection, type SectionDetail, type StudiedWord } from '@/features/book/api'
import { savedIn, savedWordPath, useSavedWords, waitingWords } from '@/features/book/saved-words'
import { allMeanings } from '@/lib/book'
import { answer, answerPath, type Clue, dropGoneWords, keepClue, keepPractice, lastClueFirst, markScheduled, onlyThoseWith, type Practice, type SingleClue, readingPath, relatedTermsPath, resumePractice, sectionPath, startPractice, undoAnswer, withSkippedWords } from './kept-practice'
import { preloadAudio } from '@/lib/audio-cache'
import { isAutoPlayOn } from '@/lib/auto-play'
import { saveLater } from '@/lib/outbox'
import { createUUID } from '@/lib/uuid'
import { affixQuestions, affixRound } from './affix-practice'
import { ChoiceCard } from './choice-card'
import { PrepositionCard } from './preposition-card'
import { allLearned, chosenWords, relatedTermPath, useRelatedTerms, useLearned, useReviewTomorrow } from './api'
import { keptExam, learnedOnce, missedWordIds } from './exam'
import { useExamWords } from './exam-api'
import { fillIn, withMeaningOptions, withOtherOptions } from './meaning-options'
import { mixedClue } from './mixed-clue'
import { forgetMissedUse, isUseClue, markMissedUse, missedUseOf, restoreMissedUse, settleMissedUse, wordsMissedBefore } from './missed-uses'
import { NearSynonymCard } from './near-synonym-card'
import { relatedTermsOf } from './related-terms'
import { countUseAnswer, uncountUseAnswer } from './use-results'
import { WordFormCard } from './word-form-card'

const preloadedWords = 4
const onlyClueOf: Record<string, Clue | undefined> = { 'near-synonyms': 'near-synonym', patterns: 'preposition', 'word-forms': 'word-form' }

const choices: Choice[] = [
  { value: 'forgot', label: '還不熟', shortcut: '1', hint: '等一下再來' },
  { value: 'recalled', label: '記得', shortcut: '2', hint: '這次不再出現' },
]

function rememberedPath({ relatedTo, isSaved, listedAffix, headword }: StudiedWord) {
  if (listedAffix) return rememberedAffixPath(headword)
  if (relatedTo) return relatedTermPath(headword)
  return isSaved ? `${savedWordPath(headword)}/remembered` : null
}

export function PracticePage() {
  const { words: chosen = '' } = useParams()
  const learned = useLearned()
  const leaveTo = chosen === 'week' ? '/calendar' : '/learned'
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      {learned.isSuccess ? (
        <Round chosen={chosen} words={chosenWords(learned.data, chosen)} others={allLearned(learned.data)} leaveTo={leaveTo} onlyClue={onlyClueOf[chosen] ?? null} />
      ) : (
        <div className="px-5 py-6">
          <LeaveLink to={leaveTo} />
          <div className="mt-6">
            <QueryState query={learned}>{() => null}</QueryState>
          </div>
        </div>
      )}
    </main>
  )
}

export function RelatedTermsPage() {
  const terms = useRelatedTerms()
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      {terms.isSuccess && terms.isFetchedAfterMount ? (
        <Round chosen="related" words={terms.data.related} />
      ) : (
        <div className="px-5 py-6">
          <LeaveLink to="/learned" />
          <div className="mt-6">
            <QueryState query={terms}>{() => null}</QueryState>
          </div>
        </div>
      )}
    </main>
  )
}

export function AffixPracticePage() {
  const affixes = useAffixes()
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      {affixes.isSuccess && affixes.isFetchedAfterMount ? (
        <Round chosen="affixes" words={affixRound(affixes.data)} others={affixQuestions(affixes.data)} leaveTo="/affixes" />
      ) : (
        <div className="px-5 py-6">
          <LeaveLink to="/affixes" />
          <div className="mt-6">
            <QueryState query={affixes}>{() => null}</QueryState>
          </div>
        </div>
      )}
    </main>
  )
}

export function ExamPracticePage() {
  const words = useExamWords()
  const missed = missedWordIds(keptExam())
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      {words.isSuccess ? (
        <Round chosen="exam" words={words.data.filter(({ id }) => missed.includes(id))} others={learnedOnce(words.data)} leaveTo="/exam" />
      ) : (
        <div className="px-5 py-6">
          <LeaveLink to="/exam" />
          <div className="mt-6">
            <QueryState query={words}>{() => null}</QueryState>
          </div>
        </div>
      )}
    </main>
  )
}

export function MissedUsesPage() {
  const words = useExamWords()
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      {words.isSuccess ? (
        <Round chosen="missed-uses" words={wordsMissedBefore(words.data)} onlyClue="missed-use" />
      ) : (
        <div className="px-5 py-6">
          <LeaveLink to="/learned" />
          <div className="mt-6">
            <QueryState query={words}>{() => null}</QueryState>
          </div>
        </div>
      )}
    </main>
  )
}

export function SavedWordsPage() {
  const saved = useSavedWords()
  const learned = useLearned()
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      {saved.isSuccess && saved.isFetchedAfterMount && !learned.isPending ? (
        <Round chosen="saved" words={waitingWords(saved.data)} others={learned.data && allLearned(learned.data)} />
      ) : (
        <div className="px-5 py-6">
          <LeaveLink to="/learned" />
          <div className="mt-6">
            <QueryState query={saved}>{() => null}</QueryState>
          </div>
        </div>
      )}
    </main>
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
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      {words.isSuccess && isReady ? (
        <Round chosen={reading} words={[...learnedFirst(words.data), ...waitingWords(savedIn(article.data, saved.data))]} leaveTo={reading} />
      ) : (
        <div className="px-5 py-6">
          <LeaveLink to={reading} />
          <div className="mt-6">
            <QueryState query={words}>{() => null}</QueryState>
          </div>
        </div>
      )}
    </main>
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
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      {section.isSuccess ? (
        <Round chosen={chosen} title={titleOf(section.data)} words={wordsOf(section.data)} leaveTo={path} />
      ) : (
        <div className="px-5 py-6">
          <LeaveLink to={path} />
          <div className="mt-6">
            <QueryState query={section}>{() => null}</QueryState>
          </div>
        </div>
      )}
    </main>
  )
}

type RoundProps = { chosen: string; title?: string; words: StudiedWord[]; leaveTo?: string; others?: StudiedWord[]; onlyClue?: Clue | null }

function Round({ chosen, title, words: startingWords, others = [], leaveTo: usualLeaveTo = '/learned', onlyClue = null }: RoundProps) {
  const queryClient = useQueryClient()
  const state = useLocation().state as { from?: string; showsFinished?: boolean } | null
  const leaveTo = state?.from === fromToday.from ? '/' : usualLeaveTo
  const [words] = useState(() => withMeaningOptions(startingWords, others))
  const [practice, setPractice] = useState<Practice>(() => {
    const resumed = resumePractice(chosen, words, state?.showsFinished)
    return { ...resumed, clue: resumed.clue ?? onlyClue, title }
  })
  const [turn, setTurn] = useState(0)
  const [isChanging, setIsChanging] = useState(false)
  const [restored, setRestored] = useState(false)
  const [picked, setPicked] = useState<string | null>(null)
  const { clue, total, pending, steps } = practice
  const current = pending.at(0)
  const isMissed = current !== undefined && practice.missed.includes(current.id)
  const asked = current ? askedClue(current, clue, isMissed) : null
  const isAskedAgain = isMissed !== (clue === 'missed-use')
  const asksUse = onlyClue !== null
  const areRelatedTerms = words.some(({ relatedTo }) => relatedTo)
  const areAffixes = words.some(({ listedAffix }) => listedAffix)
  const areSaved = words.every(({ isSaved }) => isSaved)
  const hasSaved = words.some(({ isSaved }) => isSaved)

  const has = (test: (word: StudiedWord) => unknown) => pending.some(test)
  const howMany = (test: (word: StudiedWord) => unknown) => {
    const count = pending.filter(test).length
    return count < pending.length ? `（${count} 個有題目）` : ''
  }
  const everyClue: (ClueChoice & { isOffered: unknown })[] = [
    { clue: 'word', label: areAffixes ? '看拼法，想意思' : '看英文，想意思', isOffered: true },
    { clue: 'mixed', label: '混著問，每個單字換一種問法', isOffered: has(fillIn) },
    { clue: 'choice', label: has(fillIn) ? '四個選一個，選意思' : '四個選一個，像考試那樣', isOffered: has(({ options }) => options) },
    { clue: 'parts', label: areRelatedTerms ? '看中文和相關的單字，想這個字' : areSaved ? '看中文，想單字' : '看中文和構詞，想單字', isOffered: !areAffixes },
    { clue: 'sentence', label: '看例句，想單字', isOffered: !areRelatedTerms && has(({ examples }) => examples.length > 0) },
    { clue: 'fill-in', label: '四個選一個，填進沒讀過的句子', isOffered: has(fillIn) },
    { clue: 'preposition', label: `四個選一個，選介系詞${howMany(({ pattern }) => pattern)}`, isOffered: has(({ pattern }) => pattern) },
    { clue: 'word-form', label: `四個選一個，選詞性${howMany(({ wordForm }) => wordForm)}`, isOffered: has(({ wordForm }) => wordForm) },
    { clue: 'new-sentence', label: '看沒讀過的句子，想單字', isOffered: has(({ newSentence }) => newSentence) },
    { clue: 'sound', label: '聽發音，想單字', isOffered: has(({ audio }) => audio) },
  ]

  useEffect(() => {
    const upcoming = pending.slice(0, preloadedWords).filter(({ audio }) => audio)
    void preloadAudio(
      upcoming.map(({ track }) => track),
      clue === 'sound' || (clue !== null && isAutoPlayOn()),
    )
  }, [pending, clue])

  useEffect(() => dropGoneWords(chosen, words), [chosen, words])

  function update(next: Practice) {
    setPractice(next)
    keepPractice(chosen, next)
  }

  function show(next: Practice, isRestored = false) {
    update(next)
    setRestored(isRestored)
    setPicked(null)
    setTurn((previous) => previous + 1)
    if (next.pending.length === 0) void queryClient.invalidateQueries({ queryKey: ['learned'] })
    if (next.pending.length === 0 && areAffixes) void queryClient.invalidateQueries({ queryKey: ['affixes'] })
    if (next.pending.length === 0 && hasSaved) void queryClient.invalidateQueries({ queryKey: ['saved-words'] })
  }

  function rate(word: StudiedWord, forgot: boolean) {
    const remembered = rememberedPath(word)
    if (remembered && forgot) saveLater(remembered, 'DELETE')
    if (remembered && !forgot && !practice.missed.includes(word.id)) saveLater(remembered, 'PUT')
    const answerId = createUUID()
    saveLater(answerPath(answerId), 'PUT')
    const use = isUseClue(asked) ? asked : undefined
    if (use && !practice.missed.includes(word.id)) countUseAnswer(use, !forgot)
    if (use && forgot) markMissedUse(word.id, use)
    const isSettled = use !== undefined && !forgot && settleMissedUse(word.id, use)
    const next = answer(practice, forgot, { answerId, use, isSettled })
    if (!forgot) return show(next)
    const askedAgain = withOtherOptions(word, [...words, ...others])
    show({ ...next, pending: next.pending.map((pending) => (pending.id === word.id ? askedAgain : pending)) })
  }

  function changeClue() {
    setPicked(null)
    setIsChanging(true)
    setPractice(withSkippedWords(practice, words))
  }

  function undo() {
    if (picked) return setPicked(null)
    const step = steps.at(-1)
    const word = words.find(({ id }) => id === step?.wordId)
    const remembered = word && rememberedPath(word)
    if (remembered && !step?.forgot && !step?.wasMissed) saveLater(remembered, 'DELETE')
    if (step?.answerId) saveLater(answerPath(step.answerId), 'DELETE')
    if (step?.use && !step.wasMissed) uncountUseAnswer(step.use)
    if (step?.use && step.forgot && !step.wasMissed) forgetMissedUse(step.wordId, step.use)
    if (step?.use && (step.isSettled || (step.forgot && !step.wasMissed && clue === 'missed-use'))) restoreMissedUse(step.wordId, step.use)
    show(undoAnswer(practice, words), true)
  }

  return (
    <>
      <RoundHeader
        leaveTo={leaveTo}
        label="練習進度"
        done={total - pending.length}
        total={total}
        remaining={current ? `還剩 ${pending.length} 個` : null}
        onUndo={clue && (picked || steps.length > 0) ? undo : null}
      />
      {current && !clue && (
        <section className="mx-5 mt-6 bg-field px-5 py-10 sm:mx-8 sm:px-8">
          <ClueChoices
            choices={lastClueFirst(everyClue.filter(({ isOffered }) => isOffered))}
            startsWide={isChanging}
            onChosen={(choice) => {
              keepClue(choice)
              update(startWith(choice, practice))
            }}
          />
        </section>
      )}
      {current && asked && (
        <>
          {!onlyClue && (
            <Button variant="ghost" className="mr-1 mb-1 h-11 self-end text-base sm:mr-3" onClick={changeClue}>
              換練法
            </Button>
          )}
          {(asked === 'choice' || asked === 'fill-in') && current.options ? (
            <ChoiceCard key={turn} word={current} origin={current.relatedTo} sentence={asked === 'fill-in' ? fillIn(current) : null} options={current.options} chosen={picked} onChosen={setPicked} onAnswered={(isRight) => rate(current, !isRight)} />
          ) : asked === 'preposition' && current.pattern ? (
            <PrepositionCard key={turn} pattern={current.pattern} isAskedAgain={isAskedAgain} chosen={picked} onChosen={setPicked} onAnswered={(isRight) => rate(current, !isRight)} />
          ) : asked === 'word-form' && current.wordForm ? (
            <WordFormCard key={turn} wordForm={current.wordForm} isAskedAgain={isAskedAgain} chosen={picked} onChosen={setPicked} onAnswered={(isRight) => rate(current, !isRight)} />
          ) : asked === 'near-synonym' && current.nearSynonym ? (
            <NearSynonymCard key={turn} headword={current.headword} nearSynonym={current.nearSynonym} isAskedAgain={isAskedAgain} chosen={picked} onChosen={setPicked} onAnswered={(isRight) => rate(current, !isRight)} />
          ) : (
            <Card
              key={turn}
              item={{ mode: 'review', word: current }}
              choices={choices}
              startRevealed={restored}
              clue={asked === 'new-sentence' && isMissed ? 'sentence' : asked === 'choice' || asked === 'fill-in' || isUseClue(asked) ? 'word' : asked}
              onLearned={() => rate(current, false)}
              onRated={(rating) => rate(current, rating === 'forgot')}
            />
          )}
        </>
      )}
      {!current && (
        <Finished
          total={total}
          missed={words.filter(({ id }) => practice.missed.includes(id))}
          leaveTo={leaveTo}
          asksUse={asksUse}
          canSchedule={words.length === 0 || (!areRelatedTerms && !areSaved && !areAffixes && !asksUse)}
          isScheduled={practice.scheduled ?? false}
          onScheduled={() => markScheduled(chosen)}
          onRepeat={(missed) => show({ ...startPractice(missed, clue), title })}
        />
      )}
    </>
  )
}

function askedClue(word: StudiedWord, clue: Clue | null, isMissed: boolean): SingleClue | null {
  if (clue === 'mixed') return mixedClue(word, isMissed)
  if (clue === 'missed-use') return missedUseOf(word) ?? 'word'
  return clue
}

function startWith(clue: Clue, practice: Practice) {
  if (clue === 'preposition') return onlyThoseWith('pattern', clue, practice)
  if (clue === 'word-form') return onlyThoseWith('wordForm', clue, practice)
  return { ...practice, clue }
}

type ClueChoice = { clue: Clue; label: string }

const mostChoicesAtOnce = 3
const firstChoices = 1

type ClueChoicesProps = { choices: ClueChoice[]; startsWide: boolean; onChosen: (clue: Clue) => void }

function ClueChoices({ choices, startsWide, onChosen }: ClueChoicesProps) {
  const [showsAll, setShowsAll] = useState(startsWide || choices.length <= mostChoicesAtOnce)
  const shown = showsAll ? choices : choices.slice(0, firstChoices)
  return (
    <>
      <h1 className="text-3xl font-bold">{showsAll ? '要怎麼練習？' : '開始練習'}</h1>
      <div className="mt-7 grid grid-cols-[minmax(0,1fr)] gap-3">
        {shown.map(({ clue, label }, index) => (
          <Button key={clue} variant={index === 0 ? 'default' : 'outline'} className="h-auto min-h-14 py-2 text-lg whitespace-normal" onClick={() => onChosen(clue)}>
            {label}
          </Button>
        ))}
        {!showsAll && (
          <Button variant="ghost" className="h-12 text-base" onClick={() => setShowsAll(true)}>
            其他 {choices.length - firstChoices} 種練法
          </Button>
        )}
      </div>
    </>
  )
}

type FinishedProps = { total: number; missed: StudiedWord[]; leaveTo: string; asksUse: boolean; canSchedule: boolean; isScheduled: boolean; onScheduled: () => void; onRepeat: (missed: StudiedWord[]) => void }

function Finished({ total, missed, leaveTo, asksUse, canSchedule, isScheduled, onScheduled, onRepeat }: FinishedProps) {
  const missedInBook = missed.filter(({ isSaved }) => !isSaved)
  const review = useReviewTomorrow(onScheduled)
  const isAskedForTomorrow = isScheduled || review.isSuccess
  return (
    <section className="mx-5 mt-6 mb-10 bg-field px-5 py-10 sm:mx-8 sm:px-8">
      <h1 className="text-3xl font-bold">{total > 0 ? '練習完了' : '沒有可以練習的單字'}</h1>
      {total > 0 && (
        <p className="mt-3 text-lg">
          {missed.length === 0 ? `${total} 個都一次就記得。` : `${total} 個裡，一次就記得 ${total - missed.length} 個。還不熟的是：`}
        </p>
      )}
      {missed.length > 0 && (
        <ul className="mt-3 divide-y border-y border-foreground/20">
          {missed.map(({ id, headword, senses }) => (
            <li key={id} className="py-2">
              <span lang="en" className="mr-3 text-lg font-bold break-words">
                {headword}
              </span>
              {allMeanings(senses)}
            </li>
          ))}
        </ul>
      )}
      <p role="status" className="mt-3">
        {asksUse ? (missed.length > 0 ? '答錯的，明天做完今天的份後會用同一種題目再考一次。' : '練習不影響原本的複習安排，該複習時還是會出現。') : isAskedForTomorrow ? '好，明天會先複習這幾個。答錯表示還不熟，先不算記牢。' : canSchedule ? '練習不影響原本的複習安排，該複習時還是會出現。' : '一次就記得的過一個月再問一次，還不熟的下次練習就會再出現。'}
      </p>
      {review.error && (
        <p role="alert" className="mt-3 text-destructive">
          {review.error.message}
        </p>
      )}
      <div className="mt-7 flex flex-wrap gap-3">
        {missed.length > 0 && (
          <Button className="h-auto min-h-14 max-w-full px-8 py-3 text-lg whitespace-normal" onClick={() => onRepeat(missed)}>
            再練這 {missed.length} 個
          </Button>
        )}
        {canSchedule && missedInBook.length > 0 && !isAskedForTomorrow && (
          <Button variant="outline" className="h-auto min-h-14 max-w-full px-8 py-3 text-lg whitespace-normal" disabled={review.isPending} onClick={() => review.mutate(missedInBook.map(({ id }) => id))}>
            明天複習這 {missedInBook.length} 個
          </Button>
        )}
        <Button asChild variant={missed.length > 0 ? 'outline' : 'default'} className="h-auto min-h-14 max-w-full px-8 py-3 text-lg whitespace-normal">
          <Link to="/">回到今天</Link>
        </Button>
        {leaveTo !== '/' && (
          <Button asChild variant="outline" className="h-auto min-h-14 max-w-full px-8 py-3 text-lg whitespace-normal">
            <Link to={leaveTo}>{leaveTo === '/learned' ? '練別組' : leaveTo === '/calendar' ? '回到學習紀錄' : leaveTo === '/affixes' ? '回到一覽表' : leaveTo === '/exam' ? '回到小考' : leaveTo.startsWith(readingPath('')) ? '回到短文' : '回到這一組'}</Link>
          </Button>
        )}
      </div>
    </section>
  )
}
