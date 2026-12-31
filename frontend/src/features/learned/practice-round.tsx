import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useLocation } from 'react-router'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { fromToday, rememberedAffixPath, type StudiedWord } from '@/features/book/api'
import { savedWordPath } from '@/features/book/saved-words'
import { Card, type Choice, type Clue as CardClue } from '@/features/study/card'
import { RoundHeader } from '@/features/study/round-header'
import { preloadAudio } from '@/lib/audio-cache'
import { isAutoPlayOn } from '@/lib/auto-play'
import { studyDay } from '@/lib/kept-today'
import { saveLater } from '@/lib/outbox'
import { createUUID } from '@/lib/uuid'
import { relatedTermPath } from './api'
import { BeyondCard } from './beyond-card'
import { beyondWordPath } from './beyond-words'
import { ChoiceCard } from './choice-card'
import { useExamWords } from './exam-api'
import { ClueChoices, type ClueChoice } from './clue-choices'
import { clueExamples } from './clue-examples'
import { answer, answerPath, clueFirst, dropGoneWords, keepClue, keepPractice, lastClueFirst, markDone, markNotDone, markScheduled, onlyThoseWith, resumePractice, startPractice, undoAnswer, guessedWithHelp, withHelp, withSkippedWords, type Clue, type Practice, type SingleClue, type Step } from './kept-practice'
import { listName } from './list-names'
import { fillIn, withMeaningOptions, withOtherOptions } from './meaning-options'
import { forgetMissedUse, isUseClue, markMissedUse, missedUseOf, restoreMissedUse, settleMissedUse, type UseClue } from './missed-uses'
import { mixedClue } from './mixed-clue'
import { noteUseAsked } from './mixed-uses'
import { heardSentence } from './heard-sentence'
import { HeardSentenceCard } from './heard-sentence-card'
import { NearSynonymCard } from './near-synonym-card'
import { PracticeFinished } from './practice-finished'
import { PatternCard } from './pattern-card'
import { isSecondSentenceNext, noteSentenceAsked, takeBackSentence } from './sentence-turns'
import { useKeptOnLeave } from './use-kept-on-leave'
import { countUseAnswer, uncountUseAnswer } from './use-results'
import { useAnswersPath } from './synced-uses'
import { QuestionsLeft } from './questions-left'
import { UseNote } from './use-note'
import { WordFormCard } from './word-form-card'

const preloadedWords = 4

const choices: Choice[] = [
  { value: 'forgot', label: '還不熟', shortcut: '1', hint: '等一下再來' },
  { value: 'recalled', label: '記得', shortcut: '2', hint: '這次不再出現' },
]

function rememberedPath({ beyond, relatedTo, isSaved, listedAffix, headword }: StudiedWord) {
  if (listedAffix) return rememberedAffixPath(headword)
  if (beyond) return beyondWordPath(headword)
  if (relatedTo) return relatedTermPath(headword)
  return isSaved ? `${savedWordPath(headword)}/remembered` : null
}

type Asking = { asked: SingleClue | null; isAskedAgain: boolean }
type Picked = { term: string; isRight: boolean; asking: Asking; next: Practice }
type RoundProps = { chosen: string; title?: string; name?: string; words: StudiedWord[]; leaveTo?: string; others?: StudiedWord[]; onlyClue?: Clue | null; asks?: Practice['asks'] }

export function PracticeRound({ chosen, title, name, words: startingWords, others = [], leaveTo: usualLeaveTo = '/learned', onlyClue = null, asks }: RoundProps) {
  const queryClient = useQueryClient()
  const state = useLocation().state as { from?: string; showsFinished?: boolean } | null
  const leaveTo = state?.from === fromToday.from ? '/' : usualLeaveTo
  const [words] = useState(() => withMeaningOptions(startingWords, others))
  const [practice, setPractice] = useState<Practice>(() => {
    const resumed = resumePractice(chosen, words, state?.showsFinished)
    return { ...resumed, clue: resumed.clue ?? onlyClue, title, asks: { ...resumed.asks, ...asks } }
  })
  const [startedOn] = useState(() => studyDay())
  const [turn, setTurn] = useState(0)
  const [isChanging, setIsChanging] = useState(false)
  const [restored, setRestored] = useState(false)
  const [picked, setPicked] = useState<Picked | null>(null)
  const { hold, keepNow, drop } = useKeptOnLeave()
  const { clue, total, pending, steps } = practice
  const counted = picked?.isRight ? picked.next : practice
  const current = pending.at(0)
  const isMissed = current !== undefined && practice.missed.includes(current.id)
  const isUnderway = clue !== null || steps.length > 0
  const askedAgain = counted.pending.filter(({ id }) => practice.missed.includes(id)).length
  const { asked, isAskedAgain } = picked?.asking ?? askingOf(current)
  const isGuessing = onlyClue === 'beyond'
  const recallsEnglish = onlyClue === 'parts'
  const asksUse = onlyClue !== null && !isGuessing && !recallsEnglish
  const asksOnlyUse = asksUse || isUseClue(clue)
  const areRelatedTerms = words.some(({ relatedTo }) => relatedTo)
  const areAffixes = words.some(({ listedAffix }) => listedAffix)
  const areSaved = words.every(({ isSaved }) => isSaved)
  const hasSaved = words.some(({ isSaved }) => isSaved)

  const everyLearned = useExamWords(asked === 'heard-sentence')
  const pool = [...words, ...others]
  const heard = current && asked === 'heard-sentence' ? heardSentence(current) : null

  const has = (test: (word: StudiedWord) => unknown) => pending.some(test)
  const howMany = (test: (word: StudiedWord) => unknown) => {
    const count = pending.filter(test).length
    return count < pending.length ? count : undefined
  }
  const everyClue: (ClueChoice & { isOffered: unknown })[] = [
    { clue: 'word', kind: '自己想', label: areAffixes ? '看拼法，想意思' : '看英文，想意思', isOffered: true },
    { clue: 'mixed', kind: '混著問', label: '每個單字換一種問法', isOffered: has(fillIn) },
    { clue: 'choice', kind: '四選一', label: '選意思', isOffered: has(({ options }) => options) },
    { clue: 'parts', kind: '自己想', label: areRelatedTerms ? '看中文和相關字，想單字' : areSaved ? '看中文，想單字' : '看中文和構詞，想單字', isOffered: !areAffixes },
    { clue: 'sentence', kind: '自己想', label: '看例句，想單字', isOffered: !areRelatedTerms && has(({ examples }) => examples.length > 0) },
    { clue: 'fill-in', kind: '四選一', label: '填進沒讀過的句子', isOffered: has(fillIn) },
    { clue: 'preposition', kind: '四選一', label: '選介系詞', count: howMany(({ pattern }) => pattern), isOffered: has(({ pattern }) => pattern) },
    { clue: 'collocation', kind: '四選一', label: '選搭配的字', count: howMany(({ collocation }) => collocation), isOffered: has(({ collocation }) => collocation) },
    { clue: 'word-form', kind: '四選一', label: '選詞性', count: howMany(({ wordForm }) => wordForm), isOffered: has(({ wordForm }) => wordForm) },
    { clue: 'new-sentence', kind: '自己想', label: '看沒讀過的句子，想單字', isOffered: has(({ newSentence }) => newSentence) },
    { clue: 'sound', kind: '自己想', label: '聽發音，想單字', isOffered: has(({ audio }) => audio) },
    { clue: 'heard-sentence', kind: '四選一', label: '聽句子，選出聽到的單字', count: howMany(heardSentence), isOffered: has(heardSentence) },
  ]

  useEffect(() => {
    const upcoming = pending.slice(0, preloadedWords).filter(({ audio }) => audio)
    void preloadAudio(
      upcoming.map(({ track }) => track),
      clue === 'sound' || clue === 'heard-sentence' || clue === 'missed-use' || (clue !== null && isAutoPlayOn()),
    )
  }, [pending, clue])

  useEffect(() => dropGoneWords(chosen, words), [chosen, words])

  function askingOf(word?: StudiedWord): Asking {
    const asked = word ? askedClue(word, practice, isMissed, startedOn) : null
    return { asked, isAskedAgain: word !== undefined && isUseClue(asked) && isSecondSentenceNext(asked, word.id, isMissed !== (clue === 'missed-use')) }
  }

  function update(next: Practice) {
    setPractice(next)
    keepPractice(chosen, next)
  }

  function show(next: Practice, isRestored = false) {
    update(next)
    setRestored(isRestored)
    setPicked(null)
    setTurn((previous) => previous + 1)
  }

  function finish() {
    markDone(chosen)
    void queryClient.invalidateQueries({ queryKey: ['learned'] })
    if (asksUse) void queryClient.invalidateQueries({ queryKey: ['use-answers'] })
    if (isGuessing) void queryClient.invalidateQueries({ queryKey: ['beyond-words'] })
    if (areAffixes) void queryClient.invalidateQueries({ queryKey: ['affixes'] })
    if (hasSaved) void queryClient.invalidateQueries({ queryKey: ['saved-words'] })
  }

  function rate(word: StudiedWord, forgot: boolean) {
    const answerId = createUUID()
    noteRemembered(word, forgot, answerId)
    show(count(word, forgot, answerId))
  }

  function noteRemembered(word: StudiedWord, forgot: boolean, answerId: string) {
    const remembered = rememberedPath(word)
    const isCounted = forgot || (!practice.isRepeat && !practice.missed.includes(word.id))
    if (remembered && isCounted) saveLater(remembered, forgot ? 'DELETE' : 'PUT', undefined, undefined, { 'Answer-Id': answerId })
  }

  function count(word: StudiedWord, forgot: boolean, answerId: string): Practice {
    const use = isUseClue(asked) ? asked : undefined
    const isFirstTry = use !== undefined && !practice.missed.includes(word.id)
    if (isFirstTry) saveLater(`${useAnswersPath}/${answerId}`, 'PUT', { wordId: word.id, clue: use, isRight: !forgot })
    else saveLater(answerPath(answerId), 'PUT')
    if (isFirstTry) countUseAnswer(use, !forgot)
    if (use) noteUseAsked(use, word.id)
    if (use) noteSentenceAsked(use, word.id, isAskedAgain)
    if (use && forgot) markMissedUse(word.id, use)
    const isSettled = use !== undefined && !forgot && settleMissedUse(word.id, use)
    const answered = answer(practice, forgot, { answerId, use, isSettled, isLastTry: use !== undefined && !isFirstTry })
    const changed = forgot && withOtherOptions(word, pool)
    const next = changed ? { ...answered, pending: answered.pending.map((pending) => (pending.id === word.id ? changed : pending)) } : answered
    keepPractice(chosen, next)
    if (next.pending.length === 0) finish()
    return next
  }

  function pick(word: StudiedWord, term: string, isRight: boolean) {
    const answerId = createUUID()
    hold(() => noteRemembered(word, !isRight, answerId))
    setPicked({ term, isRight, asking: { asked, isAskedAgain }, next: count(word, !isRight, answerId) })
  }

  function answering(word: StudiedWord) {
    return {
      chosen: picked?.term ?? null,
      onChosen: (term: string, isRight: boolean) => pick(word, term, isRight),
      onAnswered: () => {
        keepNow()
        if (picked) show(picked.next)
      },
    }
  }

  function changeClue() {
    keepNow()
    const next = withSkippedWords(picked?.next ?? practice, words)
    if (picked && next.pending.length === 0) return show(picked.next)
    setPicked(null)
    setIsChanging(true)
    setPractice(next)
  }

  function undo() {
    if (picked) return undoPicked(picked)
    const step = steps.at(-1)
    takeBackRemembered(step)
    takeBack(step, practice)
    const restored = undoAnswer(practice, words)
    show(isGuessing && step ? withHelp(restored, step.wordId) : restored, true)
  }

  function undoPicked({ next }: Picked) {
    const step = next.steps.at(-1)
    if (!drop()) takeBackRemembered(step)
    takeBack(step, next)
    setPicked(null)
    update(isGuessing && step ? withHelp(practice, step.wordId) : practice)
  }

  function takeBackRemembered(step?: Step) {
    const word = words.find(({ id }) => id === step?.wordId)
    const remembered = word && rememberedPath(word)
    const wasCounted = step?.forgot || (!practice.isRepeat && !step?.wasMissed)
    if (remembered && step?.answerId && wasCounted) saveLater(remembered, 'DELETE', undefined, undefined, { 'Undo-Answer': step.answerId })
  }

  function takeBack(step: Step | undefined, { pending, isRepeat }: Practice) {
    if (pending.length === 0 && !isRepeat) markNotDone(chosen)
    if (step?.answerId) saveLater(answerPath(step.answerId), 'DELETE')
    if (step?.use) takeBackSentence(step.use, step.wordId)
    if (step?.use && !step.wasMissed) uncountUseAnswer(step.use)
    if (step?.use && step.forgot && !step.wasMissed) forgetMissedUse(step.wordId, step.use)
    if (step?.use && (step.isSettled || (step.forgot && !step.wasMissed && clue === 'missed-use'))) restoreMissedUse(step.wordId, step.use)
  }

  return (
    <>
      <RoundHeader
        leaveTo={leaveTo}
        label="練習進度"
        done={total - counted.pending.length + (asksOnlyUse ? askedAgain / 2 : 0)}
        total={isUnderway ? total : 0}
        remaining={current && isUnderway ? <QuestionsLeft left={counted.pending.length} askedAgain={askedAgain} total={total} /> : null}
        onUndo={clue && (picked || steps.length > 0) ? undo : null}
        holdsUndoPlace={current !== undefined && clue !== null}
      >
        {current && asked && !onlyClue && (
          <Button variant="ghost" className="h-11 text-base hover:bg-foreground/10" onClick={changeClue}>
            <RefreshCw aria-hidden />
            換練法
          </Button>
        )}
      </RoundHeader>
      {current && !clue && (
        <ClueChoices
          name={title ?? name ?? listName(chosen, startedOn)}
          wordCount={pending.length}
          choices={lastClueFirst(clueFirst(areRelatedTerms ? 'parts' : 'word', everyClue.filter(({ isOffered }) => isOffered)))}
          examples={clueExamples(pending)}
          asksParts={!areSaved}
          startsWide={isChanging}
          onChosen={(choice) => {
            keepClue(choice)
            update(startWith(choice, practice))
          }}
        />
      )}
      {current && asked && (
        <>
          {(asked === 'choice' || asked === 'fill-in') && current.options ? (
            <ChoiceCard key={turn} word={current} origin={current.relatedTo} sentence={asked === 'fill-in' ? fillIn(current) : null} options={current.options} {...answering(current)} />
          ) : current.beyond ? (
            <BeyondCard key={turn} word={current} question={current.beyond} onPartsShown={() => update(withHelp(practice, current.id))} {...answering(current)} />
          ) : asked === 'preposition' && current.pattern ? (
            <PatternCard key={turn} headword={current.headword} isLastTry={isMissed} pattern={current.pattern} question="空格裡是哪一個介系詞？" isAskedAgain={isAskedAgain} {...answering(current)} />
          ) : asked === 'collocation' && current.collocation ? (
            <PatternCard key={turn} headword={current.headword} isLastTry={isMissed} pattern={current.collocation} question="空格裡用哪一個字才對？" isAskedAgain={isAskedAgain} {...answering(current)} />
          ) : asked === 'word-form' && current.wordForm ? (
            <WordFormCard key={turn} headword={current.headword} isLastTry={isMissed} wordForm={current.wordForm} isAskedAgain={isAskedAgain} {...answering(current)} />
          ) : asked === 'near-synonym' && current.nearSynonym ? (
            <NearSynonymCard key={turn} isLastTry={isMissed} headword={current.headword} nearSynonym={current.nearSynonym} isAskedAgain={isAskedAgain} {...answering(current)} />
          ) : heard && everyLearned.isLoading && everyLearned.failureCount === 0 ? (
            <div role="status" className="delayed flex-1 bg-field">
              <span className="sr-only">載入中</span>
            </div>
          ) : heard ? (
            <HeardSentenceCard key={turn} headword={current.headword} isLastTry={isMissed} word={current} sentence={heard} pool={everyLearned.data ?? pool} {...answering(current)} />
          ) : (
            <Card
              key={turn}
              item={{ mode: 'review', word: current }}
              choices={choices}
              startRevealed={restored}
              fillsScreen
              clue={cardClue(asked, isMissed)}
              onLearned={() => rate(current, false)}
              onRated={(rating) => rate(current, rating === 'forgot')}
            />
          )}
        </>
      )}
      {!current && (
        <PracticeFinished
          chosen={chosen}
          total={total}
          missed={words.filter(({ id }) => practice.missed.includes(id))}
          noteOf={(word) => <UseNote word={word} use={usedClue(word, practice)} isRetest={clue === 'missed-use'} />}
          leaveTo={leaveTo}
          asksUse={asksOnlyUse}
          isGuessing={isGuessing}
          helpedCount={practice.isRepeat ? 0 : guessedWithHelp(practice)}
          clue={clue}
          canSchedule={words.length === 0 || (!areRelatedTerms && !areSaved && !areAffixes && !asksOnlyUse && !isGuessing && !recallsEnglish)}
          isRepeat={practice.isRepeat === true && !recallsEnglish}
          isScheduled={practice.scheduled ?? false}
          onScheduled={() => markScheduled(chosen)}
          onRepeat={(missed) => show({ ...startPractice(missed, clue), title, asks: practice.asks, isRepeat: true })}
        />
      )}
    </>
  )
}

function askedClue(word: StudiedWord, { clue, asks }: Practice, isMissed: boolean, startedOn: string): SingleClue | null {
  if (clue === 'mixed') return mixedClue(word, isMissed, startedOn)
  if (clue === 'mixed-use') return asks?.[word.id] ?? 'word'
  if (clue === 'missed-use') return missedUseOf(word) ?? 'word'
  return clue
}

function usedClue(word: StudiedWord, { clue, asks }: Practice): UseClue | null {
  if (clue === 'mixed-use') return asks?.[word.id] ?? null
  if (clue === 'missed-use') return missedUseOf(word)
  return isUseClue(clue) ? clue : null
}

function cardClue(asked: SingleClue, isMissed: boolean): CardClue {
  if (asked === 'new-sentence' && isMissed) return 'sentence'
  if (asked === 'choice' || asked === 'fill-in' || asked === 'beyond' || isUseClue(asked)) return 'word'
  return asked
}

function startWith(clue: Clue, practice: Practice) {
  if (clue === 'preposition') return onlyThoseWith(({ pattern }) => pattern, clue, practice)
  if (clue === 'collocation') return onlyThoseWith(({ collocation }) => collocation, clue, practice)
  if (clue === 'word-form') return onlyThoseWith(({ wordForm }) => wordForm, clue, practice)
  if (clue === 'heard-sentence') return onlyThoseWith(heardSentence, clue, practice)
  return { ...practice, clue }
}
