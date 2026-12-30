import { expect, test } from 'vitest'
import { sheetsOf } from './genre'

function sheets(kind: string, texts: string[], own = false) {
  return sheetsOf({ translation: kind && `標題（${kind}）`, own, paragraphs: texts.map((text) => ({ text })) })
}

function genres(kind: string, texts: string[], own = false) {
  return sheets(kind, texts, own).map(({ genre }) => genre)
}

test('a dialogue puts its first two speakers on two sides', () => {
  const [{ genre, shapes }] = sheets('對話', ['Mr. Poe: Is it open?', 'Front desk: Not yet.', 'Mr. Poe: Then I’ll wait: outside.', 'Guard (9:05): Fine.'])
  expect(genre).toBe('dialogue')
  expect(shapes.map(({ speaker }) => speaker)).toEqual([
    { name: 'Mr. Poe', time: '', isOnRight: false },
    { name: 'Front desk', time: '', isOnRight: true },
    { name: 'Mr. Poe', time: '', isOnRight: false },
    { name: 'Guard', time: '9:05', isOnRight: false },
  ])
  expect(shapes.map(({ body }) => body)).toEqual(['Is it open?', 'Not yet.', 'Then I’ll wait: outside.', 'Fine.'])
})

test('a dialogue with a line nobody says stays plain', () => {
  const texts = ['Ann: Hello.', 'The door closed.', 'Ben: Hi.', 'Ann: Who was that?']
  const [{ genre, shapes }] = sheets('對話', texts)
  expect(genre).toBe('plain')
  expect(shapes.map(({ body }) => body)).toEqual(texts)
})

test('labels that never come back are not speakers', () => {
  expect(genres('', ['Monday: Rain.', 'Tuesday: Sun.'], true)).toEqual(['plain'])
})

test('the header of an e-mail is read from its first paragraph', () => {
  const [{ genre, shapes, envelope }] = sheets('電子郵件', ['From: Ada Moor. To: Mr. Finch. Subject: Where is my kite?', 'Dear Mr. Finch,', 'It flew away.', 'Best regards, Ada Moor'])
  expect(genre).toBe('letter')
  expect(shapes[0]).toMatchObject({ fields: [{ label: 'From', value: 'Ada Moor' }, { label: 'To', value: 'Mr. Finch' }, { label: 'Subject', value: 'Where is my kite?' }], body: '' })
  expect(shapes[1]).toMatchObject({ greeting: 'Dear Mr. Finch,', body: '' })
  expect(shapes[3]).toMatchObject({ body: '', closing: { phrase: 'Best regards,', name: 'Ada Moor' } })
  expect(envelope).toEqual([])
})

test('a letter without a header is addressed from its greeting and its signature', () => {
  const [{ genre, envelope }] = sheets('感謝信', ['Dear Ms. Finch, Thank you for the kite.', 'It flies well.', 'Yours sincerely, Ada Moor'])
  expect(genre).toBe('letter')
  expect(envelope).toEqual([{ label: 'From', value: 'Ada Moor' }, { label: 'To', value: 'Ms. Finch' }])
})

test('a last sentence is not taken for a signature', () => {
  const [{ shapes }] = sheets('電子郵件', ['Hi Ben,', 'After lunch, Ada will call you.'])
  expect(shapes[1]).toMatchObject({ body: 'After lunch, Ada will call you.', closing: undefined })
})

test('notices are told by the ending of the title, unless they open like a letter', () => {
  expect(genres('公告', ['The pond is closed.'])).toEqual(['notice'])
  expect(genres('通知', ['Dear Ms. Finch, your kite is here.'])).toEqual(['letter'])
  expect(genres('顧客評論', ['A fine kite.'])).toEqual(['plain'])
})

test('stories stay plain even when they open with a greeting', () => {
  expect(genres('簡單', ['Hi Ben, said the note.'])).toEqual(['plain'])
  expect(genres('', ['Dear Ben, said the note.'])).toEqual(['plain'])
})

test('two texts in one reading each get their own look', () => {
  const [notice, letter, ...rest] = sheets('公告與電子郵件', ['Text 1: A sign by the pond. No kites today.', 'Come back soon.', 'Text 2: An e-mail from Ada. Subject: Kites. Hello, may I ask why?'])
  expect(rest).toEqual([])
  expect(notice).toMatchObject({ genre: 'notice', first: 0, shapes: [{ heading: 'Text 1: A sign by the pond.', body: 'No kites today.' }, { heading: '', body: 'Come back soon.' }] })
  expect(letter).toMatchObject({ genre: 'letter', first: 2, shapes: [{ heading: 'Text 2: An e-mail from Ada.', fields: [{ label: 'Subject', value: 'Kites' }], greeting: 'Hello,', body: 'may I ask why?' }] })
})

test('an own article looks like a letter when it is written as one', () => {
  expect(genres('', ['Hi Ben,', 'The kite is here.'], true)).toEqual(['letter'])
  expect(genres('', ['Hello, world of kites.'], true)).toEqual(['plain'])
  expect(genres('', ['The kite is here.'], true)).toEqual(['plain'])
})
