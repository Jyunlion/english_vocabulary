import { expect, test } from 'vitest'
import type { Section, Word } from '@/lib/book'
import { addStep, afterKnown, afterLearning, afterPostponed, afterRating, continueFrom, placeAmongNew, progress, isLastTry, newWordsIn, onNewDay, replacementFor, returnsIn, startSession, stepsLeft, undoStep, withNextReview, type QueueItem, type Session, type Step } from './session'

const next = { recalled: 2, easy: 8 }

function item(id: number, mode: QueueItem['mode']): QueueItem {
  return { mode, word: { id } as Word, section: {} as Section, next }
}

function start(...items: QueueItem[]) {
  return startSession({ date: '2026-03-05', items, learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 })
}

test('a learned word comes back for recall at the end of the round', () => {
  const session = afterLearning(start(item(1, 'learn'), item(2, 'learn')))
  expect(session.pending.map(({ word, mode }) => [word.id, mode])).toEqual([
    [2, 'learn'],
    [1, 'review'],
  ])
  expect(progress(session)).toBe(0.25)
})

test('each new word has its place among the new words of the day', () => {
  const session = start(item(1, 'learn'), item(2, 'review'), item(3, 'learn'))
  expect(placeAmongNew(session)).toEqual({ place: 1, total: 2 })
  expect(placeAmongNew(afterRating(afterLearning(session), 'recalled', ''))).toEqual({ place: 2, total: 2 })
  expect(placeAmongNew({ ...session, learned: 5 })).toEqual({ place: 6, total: 7 })
})

test('new words seen on an earlier day or on another page count as new once they are rated', () => {
  const session = startSession({ date: '2026-03-05', items: [{ ...item(1, 'review'), seen: 'earlier' }, { ...item(2, 'review'), learnedOnPage: 5 }, item(3, 'learn'), item(4, 'review')], learnedToday: 1, metBeforeToday: 1, recalledToday: 2, spare: [], knownToday: 0 })
  expect(placeAmongNew(session)).toEqual({ place: 3, total: 5 })
  const forgotten = afterRating(session, 'forgot', 'a')
  expect(newWordsIn(forgotten)).toBe(3)
  const recalled = afterRating(forgotten, 'recalled', 'b')
  expect(newWordsIn(recalled)).toBe(4)
  const all = afterRating(afterRating(afterRating(afterLearning(recalled), 'recalled', 'c'), 'recalled', 'd'), 'recalled', 'e')
  expect(all.pending).toEqual([])
  expect(newWordsIn(all)).toBe(5)
  expect(newWordsIn(undoStep(forgotten, { item: session.pending[0], rating: 'forgot', reviewPath: 'a' }))).toBe(2)
})

test('five new words in a row are followed by a few recalls while there are more to learn', () => {
  const learnFor = (session: Session, times: number) => Array.from({ length: times }).reduce<Session>((current) => afterLearning(current), session)
  const newWords = (count: number) => Array.from({ length: count }, (_, index) => item(index + 1, 'learn'))
  const order = (session: Session) => session.pending.map(({ word, mode }) => (mode === 'learn' ? `new ${word.id}` : `${word.id}`))
  const paused = learnFor(start(...newWords(8)), 5)
  expect(order(paused)).toEqual(['1', '2', '3', 'new 6', 'new 7', 'new 8', '4', '5'])
  expect(order(learnFor(start(...newWords(7)), 5))).toEqual(['new 6', 'new 7', '1', '2', '3', '4', '5'])
  const recalled = ['a', 'b', 'c'].reduce((session, path) => afterRating(session, 'recalled', path), paused)
  expect(order(learnFor(recalled, 3))).toEqual(['4', '5', '6', '7', '8'])
})

test('a forgotten word is asked again until it is recalled', () => {
  const forgotten = afterRating(start(item(1, 'review'), item(2, 'review')), 'forgot', 'first')
  expect(forgotten.pending.map(({ word }) => word.id)).toEqual([2, 1])
  expect(progress(forgotten)).toBe(0)
  expect(returnsIn('easy', forgotten.pending[1].next)).toBeNull()
  expect(withNextReview(forgotten, 'other', next).pending[1].next).toBeNull()
  expect(withNextReview(forgotten, 'first', next).pending[1].next).toEqual(next)
  const finished = afterRating(afterRating(forgotten, 'recalled', 'second'), 'easy', 'third')
  expect(finished.pending).toEqual([])
  expect(finished.recalled).toBe(2)
  expect(progress(finished)).toBe(1)
})

test('several steps can be undone one after another', () => {
  const opening = start(item(1, 'review'), item(2, 'review'), item(3, 'learn'))
  const [first, second, third] = opening.pending
  const recalled = afterRating(opening, 'recalled', 'a')
  const forgotten = afterRating(recalled, 'forgot', 'b')
  const learned = afterLearning(forgotten)
  const steps = [
    { item: first, rating: 'recalled', reviewPath: 'a' },
    { item: second, rating: 'forgot', reviewPath: 'b' },
    { item: third, rating: null, reviewPath: null },
  ] satisfies Step[]
  expect(undoStep(learned, steps[2]).pending.map(({ word, mode }) => [word.id, mode])).toEqual([
    [3, 'learn'],
    [2, 'review'],
  ])
  expect(steps.reduceRight(undoStep, learned)).toEqual(opening)
})

test('only the latest steps are kept', () => {
  const step: Step = { item: item(1, 'review'), rating: 'easy', reviewPath: 'a' }
  const steps = Array.from({ length: 12 }, (_, index) => ({ ...step, reviewPath: String(index) })).reduce(addStep, [] as Step[])
  expect(steps.map(({ reviewPath }) => reviewPath)).toEqual(['2', '3', '4', '5', '6', '7', '8', '9', '10', '11'])
})

test('progress continues after an interruption', () => {
  const resumed = startSession({ date: '2026-03-05', items: [item(3, 'learn'), item(1, 'review')], learnedToday: 2, recalledToday: 1, spare: [], knownToday: 0 })
  expect(stepsLeft(resumed)).toBe(3)
  expect(progress(resumed)).toBe(0.5)
})

test('each rating tells when the word returns', () => {
  const later = { recalled: 59, easy: 100 }
  expect(returnsIn('forgot', later)).toBe('今天再來')
  expect(returnsIn('recalled', later)).toBe('59 天後')
  expect(returnsIn('easy', later)).toBe('約 3 個月後')
  expect(returnsIn('recalled', { recalled: 1, easy: 4 })).toBe('明天再來')
  const alike = { recalled: 82, easy: 95 }
  expect([returnsIn('recalled', alike), returnsIn('easy', alike)]).toEqual(['82 天後', '95 天後'])
})

test('a forgotten repeated word comes back as a plain review', () => {
  const repeated = { ...item(1, 'review'), learnedOnPage: 28, introduction: { translation: '測試', wordCount: 2 } }
  expect(afterRating(start(repeated), 'forgot', 'first').pending[0]).toMatchObject({ learnedOnPage: 0, introduction: null })
})

test('a word forgotten three times in a day waits until tomorrow', () => {
  const twice = afterRating(afterRating(start(item(1, 'review')), 'forgot', 'a'), 'forgot', 'b')
  expect(isLastTry(twice.pending[0])).toBe(true)
  expect(returnsIn('forgot', null, true)).toBe('明天再來')
  const third = afterRating(twice, 'forgot', 'c')
  expect(third.pending).toEqual([])
  expect(third.recalled).toBe(0)
  expect(undoStep(third, { item: twice.pending[0], rating: 'forgot', reviewPath: 'c' })).toEqual(twice)
})

test('a word that was already known needs no recall, and that can be undone', () => {
  const opening = start(item(1, 'learn'), item(2, 'learn'))
  const known = afterKnown(opening)
  expect(known.pending.map(({ word }) => word.id)).toEqual([2])
  expect(progress(known)).toBe(1 / 3)
  expect(undoStep(known, { item: opening.pending[0], rating: 'easy', reviewPath: 'a' })).toEqual(opening)
})

test('a known word is replaced by the next new word until none is left', () => {
  const opening: Session = { ...start(item(1, 'learn'), item(2, 'learn'), item(3, 'review')), spare: [item(4, 'learn')] }
  const replacedBy = replacementFor(opening)
  const once = afterKnown(opening)
  expect(once.pending.map(({ word }) => word.id)).toEqual([2, 4, 3])
  const twice = afterKnown(once)
  expect(twice.pending.map(({ word }) => word.id)).toEqual([4, 3])
  expect([twice.known, twice.learned, twice.recalled]).toEqual([2, 0, 0])
  const steps: Step[] = [
    { item: opening.pending[0], rating: 'easy', reviewPath: 'a', replacedBy },
    { item: once.pending[0], rating: 'easy', reviewPath: 'b', replacedBy: replacementFor(once) },
  ]
  expect(steps.reduceRight(undoStep, twice)).toEqual(opening)
})

test('a round loaded again continues with the card that was on the screen', () => {
  const loaded = start(item(1, 'review'), item(2, 'review'), item(3, 'review'))
  const order = (left?: QueueItem) => continueFrom(loaded, left).pending.map(({ word }) => word.id)
  expect(order(item(3, 'review'))).toEqual([3, 1, 2])
  expect(order(item(3, 'learn'))).toEqual([1, 2, 3])
  expect(order(item(9, 'review'))).toEqual([1, 2, 3])
  expect(order()).toEqual([1, 2, 3])
})

test('a postponed word makes room for another, which introduces the affix instead, and comes back with undo', () => {
  const introduction = { translation: '再', wordCount: 5 }
  const first = { ...item(1, 'learn'), introduction }
  const session = { ...start(first, item(3, 'review')), spare: [item(2, 'learn')] }
  const later = afterPostponed(session)
  expect(later.pending.map(({ word }) => word.id)).toEqual([2, 3])
  expect(later.pending[0].introduction).toEqual(introduction)
  expect(later.known).toBe(0)
  const undone = undoStep(later, { item: first, rating: null, reviewPath: null, replacedBy: 2, isPostponed: true })
  expect(undone.pending.map(({ word }) => word.id)).toEqual([1, 3])
  expect(undone.spare.map(({ word }) => word.id)).toEqual([2])
  expect(undone.learned).toBe(0)
})

test('a new day starts the tries over and counts words seen the day before as met before', () => {
  const session = onNewDay(start({ ...item(1, 'review'), missedToday: 2 }, { ...item(2, 'review'), seen: 'today' }, item(3, 'review')))
  expect(isLastTry(session.pending[0])).toBe(false)
  expect(afterRating(session, 'forgot', '').pending.map(({ word }) => word.id)).toEqual([2, 3, 1])
  expect(session.pending.map(({ seen }) => seen)).toEqual([undefined, 'earlier', undefined])
})
