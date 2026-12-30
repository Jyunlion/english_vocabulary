import { expect, test } from 'vitest'
import type { WordPart } from './book'
import { breakdownOf } from './breakdown'

const root = (form: string, meaning: string, translation?: string): WordPart => ({ form, meaning, translation, kind: 'root' })
const ending: WordPart = { form: 'ous', meaning: '形容詞字尾', kind: 'suffix' }

test('a part the book reads differently keeps its real meaning, and the reading of the book moves aside', () => {
  const breakdown = breakdownOf({ headword: 'lampous', parts: [root('lamp', 'light', '其實是「湖」'), ending], origin: '書上把 lamp 拆成「燈」，這裡其實是「湖」：住在湖邊的，就是安靜的。' })
  expect(breakdown).toEqual({
    parts: [{ form: 'lamp', kind: 'root', meaning: '湖' }, ending],
    book: [{ form: 'lamp', kind: 'root', meaning: 'light', translation: '燈' }],
    isWholeWord: false,
    story: '住在湖邊的，就是安靜的。',
    aid: '',
  })
})

test.each([
  ['書上把 lamp 拆成「燈」，字源是「湖」，ous 是「多」：湖很多的。', 'ous 是「多」：湖很多的。'],
  ['書上把 lamp 拆成「燈」，這裡其實是「湖」（lake）：住在湖邊的。', '「湖」（lake）：住在湖邊的。'],
  ['書上把 lamp 拆成「燈」，其實和 lake（湖）同一家：住在湖邊的。', '其實和 lake（湖）同一家：住在湖邊的。'],
  ['書上把 lamp 拆成「燈」，這裡其實是「湖」；記的時候可以想成湖上的燈。', ''],
])('%s only says what is not drawn yet', (origin, story) => {
  expect(breakdownOf({ headword: 'lampous', parts: [root('lamp', 'light', '其實是「湖」')], origin }).story).toBe(story)
})

test('a way to remember the word stays with the reading of the book', () => {
  const lamp = root('lamp', 'light', '燈')
  expect(breakdownOf({ headword: 'lamp', parts: [lamp], origin: '記的時候可以想成夜裡的燈，所以是亮的；字源其實是「湖」。' })).toEqual({
    parts: [{ form: 'lamp', kind: 'root', meaning: '湖' }],
    book: [lamp],
    isWholeWord: true,
    story: '',
    aid: '記的時候可以想成夜裡的燈，所以是亮的。',
  })
  expect(breakdownOf({ headword: 'lampous', parts: [lamp, ending], origin: '書上用「燈」幫助聯想：亮得刺眼。字源其實是希臘文的「湖」，所以是安靜的。' })).toMatchObject({
    parts: [{ form: 'lampous', meaning: '湖' }],
    book: [lamp, ending],
    story: '希臘文的「湖」，所以是安靜的。',
    aid: '亮得刺眼。',
  })
})

test('an origin that is only likely says so', () => {
  expect(breakdownOf({ headword: 'lampous', parts: [root('lamp', 'light', '可能是「湖」'), ending] }).parts[0].meaning).toBe('可能是湖')
  expect(breakdownOf({ headword: 'lampous', parts: [root('lamp', 'light', '燈'), ending], origin: '書上拆成「燈」，字源可能是「湖」：住在湖邊的。' })).toMatchObject({ parts: [{ form: 'lampous', meaning: '可能是湖' }], story: '住在湖邊的。' })
})

test('parts that do not fit at all give way to the whole word', () => {
  expect(breakdownOf({ headword: 'lampous', parts: [root('lamp', 'light', '燈'), ending], origin: '這裡拆開的意思對不上，字源是「湖」：住在湖邊的。' })).toMatchObject({ isWholeWord: true, parts: [{ meaning: '湖' }], story: '住在湖邊的。' })
})

test.each(['字源是「湖」：住在湖邊的。', '像燈一樣亮，其實不難記。', '字源還不確定，這樣記比較容易。', undefined])('an origin that agrees with the book changes nothing: %s', (origin) => {
  const parts = [root('lamp', 'light', '燈'), ending]
  expect(breakdownOf({ headword: 'lampous', parts, origin })).toEqual({ parts, book: [], isWholeWord: false, story: origin ?? '', aid: '' })
})

test('a word that is not taken apart keeps its whole origin', () => {
  const origin = '字源其實是「湖」：住在湖邊的。'
  expect(breakdownOf({ headword: 'lamp', parts: null, origin })).toEqual({ parts: [], book: [], isWholeWord: false, story: origin, aid: '' })
})
