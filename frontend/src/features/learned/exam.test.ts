import { afterEach, expect, test } from 'vitest'
import type { StudiedWord } from '@/features/book/api'
import { choose, drawQuestions, examSize, gainOverLast, goTo, isExamDue, learnedOnce, marked, missedWordIds, nextPosition, isFarBelow, rememberedBetween, startExam, unansweredIn } from './exam'

const letters = [...'燈河椅匙窗雲鞋鼓鐘傘橋井帆繩箱罐鏡梯鍋碗杯盤刀叉毯枕門牆瓦磚']

function word(id: number, more: Partial<StudiedWord> = {}) {
  const headword = `thing${id}`
  const newSentence = { text: `She kept the ${headword} there.`, translation: `她把東西 ${id} 放在那裡。`, focus: [headword] }
  return { id, headword, status: 'learning', senses: [{ partOfSpeech: '名', meaning: letters[id] }], newSentence, ...more } as StudiedWord
}

const words = letters.map((_, id) => word(id))

afterEach(() => localStorage.clear())

test('half of the twenty questions complete a sentence, each with four options that include the answer', () => {
  for (let times = 0; times < 20; times += 1) {
    const questions = drawQuestions(words)
    expect(new Set(questions.map(({ wordId }) => wordId)).size).toBe(examSize)
    expect(questions.filter(({ sentence }) => sentence)).toHaveLength(examSize / 2)
    for (const { headword, options } of questions) {
      expect(new Set(options.map(({ term }) => term)).size).toBe(4)
      expect(options.map(({ term }) => term)).toContain(headword)
    }
  }
})

test('every learned word can be drawn, but no new one', () => {
  const drawn = new Set<number>()
  const some = words.map((item) => (item.id < 5 ? { ...item, status: 'new' as const } : item))
  for (let times = 0; times < 60; times += 1) drawQuestions(some).forEach(({ wordId }) => drawn.add(wordId))
  expect([...drawn].toSorted((a, b) => a - b)).toEqual(words.map(({ id }) => id).slice(5))
})

test('words without a usable sentence are asked by meaning', () => {
  const inflected = { text: 'Many things here.', translation: '這裡很多東西。', focus: ['things'] }
  const questions = drawQuestions(words.map((item) => ({ ...item, newSentence: item.id % 2 ? null : inflected })))
  expect(questions).toHaveLength(examSize)
  expect(questions.every(({ sentence }) => sentence === null)).toBe(true)
})

test('a word that is in the book twice is asked once', () => {
  expect(learnedOnce([word(1), word(2, { headword: 'Thing1' }), word(3)])).toHaveLength(2)
})

test('too few words or options make fewer questions', () => {
  expect(drawQuestions(words.slice(0, 19))).toHaveLength(19)
  expect(drawQuestions(words.map((item) => ({ ...item, senses: [{ partOfSpeech: '名', meaning: '東西' }] })))).toEqual([])
})

test('an answer can be changed and unanswered questions are not right', () => {
  const questions = drawQuestions(words)
  const wrong = questions[0].options.find(({ term }) => term !== questions[0].headword)!
  let exam = choose(startExam(questions), questions[0].headword)
  exam = choose(exam, wrong.term)
  exam = choose(goTo(exam, 1), questions[1].headword)
  expect(unansweredIn(exam)).toHaveLength(examSize - 2)
  expect(marked(exam)[0]).toMatchObject({ isRight: false, chosen: wrong })
  expect(marked(exam)[1].isRight).toBe(true)
  expect(marked(exam)[2]).toMatchObject({ isRight: false, chosen: null })
  expect(missedWordIds(exam)).toEqual([])
  expect(missedWordIds({ ...exam, submitted: true })).toHaveLength(examSize - 1)
})

test('results are only compared when they did not get worse', () => {
  const result = (correct: number, total = 20) => ({ id: String(correct), date: '2026-03-10', correct, total })
  expect(gainOverLast([result(15), result(12)])).toBe(3)
  expect(gainOverLast([result(15), result(15)])).toBe(0)
  expect(gainOverLast([result(11), result(15)])).toBeNull()
  expect(gainOverLast([result(15), result(4, 5)])).toBeNull()
  expect(gainOverLast([result(15)])).toBeNull()
})

test('an exam is offered again after seven days', () => {
  const taken = (date: string) => [{ id: 'a', date, correct: 15, total: 20 }]
  expect(isExamDue([], '2026-03-10')).toBe(true)
  expect(isExamDue(taken('2026-03-04'), '2026-03-10')).toBe(false)
  expect(isExamDue(taken('2026-03-03'), '2026-03-10')).toBe(true)
})

test('after the last page the next question is the next unanswered one', () => {
  const questions = drawQuestions(words)
  let exam = startExam(questions)
  expect(nextPosition(exam)).toBe(1)
  exam = goTo(exam, examSize)
  exam = choose(goTo(exam, 4), questions[4].headword)
  exam = choose(goTo(exam, 2), questions[2].headword)
  expect(nextPosition(goTo(exam, 3))).toBe(5)
  expect(nextPosition(goTo(exam, examSize - 1))).toBe(examSize)
})

test('words asked in the last exam come after all the others', () => {
  const before = words.slice(0, words.length - examSize).map(({ id }) => id)
  expect(drawQuestions(words, before).every(({ wordId }) => !before.includes(wordId))).toBe(true)
})

test('the share of right answers says about how many learned words are remembered', () => {
  const questions = drawQuestions(words)
  expect(rememberedBetween(14, startExam(questions, 609))).toEqual({ fewest: 360, most: 490 })
  expect(rememberedBetween(18, startExam(questions, 80))).toEqual({ fewest: 65, most: 75 })
  expect(rememberedBetween(19, startExam(questions, 80))).toEqual({ fewest: 70, most: 75 })
  expect(rememberedBetween(14, startExam(questions, examSize))).toBeNull()
  expect(rememberedBetween(14, startExam(questions))).toBeNull()
  expect(rememberedBetween(0, startExam(questions, 609))).toBeNull()
  expect(rememberedBetween(examSize, startExam(questions, 609))).toBeNull()
})

test('a score is far below the reviews only when even its best guess falls well short', () => {
  expect(isFarBelow(0.4, { firmCount: 85, learnedCount: 100 })).toBe(true)
  expect(isFarBelow(0.76, { firmCount: 85, learnedCount: 100 })).toBe(false)
  expect(isFarBelow(0.4, { firmCount: 0, learnedCount: 100 })).toBe(false)
})
