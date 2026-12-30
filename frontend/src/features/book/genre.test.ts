import { expect, test } from 'vitest'
import { blocksOf, kindOf, sheetsOf, placesIn } from './genre'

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

test('a header line of an own article is kept whole', () => {
  const [{ shapes }] = sheets('', ['From: Ada J. Moor', 'To: Ben', 'Subject: Meeting at 3 p.m. on Friday', 'Hi Ben,', 'See you there.'], true)
  expect(shapes.slice(0, 3).map(({ fields, body }) => [fields[0].value, body])).toEqual([['Ada J. Moor', ''], ['Ben', ''], ['Meeting at 3 p.m. on Friday', '']])
})

test('an own article with its header in one paragraph is split at the labels', () => {
  const [{ shapes }] = sheets('', ['From: Ada J. Moor To: Ben. Subject: The kites. They are here.', 'Ada'], true)
  expect(shapes[0].fields.map(({ label }) => label)[0]).toBe('From')
  expect(shapes[0].body).toBe('They are here.')
})

function firstFields(text: string, own = false) {
  const [{ shapes }] = sheets(own ? '' : '電子郵件', [text, 'See you there.'], own)
  return [...shapes[0].fields.map(({ label, value }) => `${label}=${value}`), shapes[0].body]
}

test.each([
  ['Subject: The picnic. We will meet at noon and bring food.', ['Subject=The picnic', 'We will meet at noon and bring food.']],
  ['Subject: Ready for the kites? Here is the plan.', ['Subject=Ready for the kites?', 'Here is the plan.']],
  ['Subject: Plan B. We will use the other kite.', ['Subject=Plan B', 'We will use the other kite.']],
  ['Subject: Plan B.', ['Subject=Plan B', '']],
  ['Subject: Kites, approx. cost per child', ['Subject=Kites, approx. cost per child', '']],
  ['To: Kite Co. Subject: Order for ten kites', ['To=Kite Co.', 'Subject=Order for ten kites', '']],
  ['To: Kite Co.', ['To=Kite Co.', '']],
  ['To: Team B. We will use the other kite.', ['To=Team B', 'We will use the other kite.']],
  ['To: Team B. I will bring the kites.', ['To=Team B', 'I will bring the kites.']],
  ['From: Ada J. Moor. To: Ben K. R. Finch, Sales. Subject: Kites. They are here.', ['From=Ada J. Moor', 'To=Ben K. R. Finch, Sales', 'Subject=Kites', 'They are here.']],
  ['From: Zoë Á. Müller of Kite Co. To: Ben', ['From=Zoë Á. Müller of Kite Co.', 'To=Ben', '']],
])('the header fields of "%s" end where their sentence or the next label says', (text, parts) => {
  expect(firstFields(text)).toEqual(parts)
  expect(firstFields(text, true)).toEqual(parts)
})

test('a greeting after a team named by a letter is not part of its name', () => {
  const [{ shapes }] = sheets('電子郵件', ['To: Team B. Dear Ms. Finch, the kites are here.'])
  expect(shapes[0]).toMatchObject({ fields: [{ label: 'To', value: 'Team B' }], greeting: 'Dear Ms. Finch,', body: 'the kites are here.' })
})

test('a last line without a full stop is not taken for a signature', () => {
  const [{ shapes, envelope }] = sheets('', ['Hi Ben,', 'The kites are here.', 'If possible, I will call you on Monday'], true)
  expect(shapes.at(-1)?.closing).toBeUndefined()
  expect(envelope).toEqual([{ label: 'To', value: 'Ben' }])
})

test.each([
  ['Best wishes, José', 'José'],
  ['Kind regards, Renée Müller', 'Renée Müller'],
  ['Yours sincerely, Ada Moor, sales manager', 'Ada Moor, sales manager'],
  ['Many thanks, Émile Moor, head of the kite club', 'Émile Moor, head of the kite club'],
  ['See you there, Ada Moor, Sales Manager', 'Ada Moor, Sales Manager'],
])('"%s" is a signature', (last, name) => {
  expect(sheets('電子郵件', ['Hi Ben,', last])[0].shapes[1].closing?.name).toBe(name)
})

test.each([
  'After lunch, José will call you.',
  'After lunch, Ada, bring the kites',
  'In short, Ben, please call me on Monday.',
  'Many thanks, Ben, for the kites',
  'Many thanks, Ben, see you on Monday',
  'Many thanks, Ben, the kites are here.',
])('"%s" is a sentence, not a signature', (last) => {
  expect(sheets('電子郵件', ['Hi Ben,', last])[0].shapes[1]).toMatchObject({ body: last, closing: undefined })
})

test('the kind in a list is told from the ending of the title, like the look of the page', () => {
  const kinds = { 對話: 'dialogue', 訊息對話: 'dialogue', 道歉信: 'letter', 電子郵件: 'letter', 進度報告: 'letter', 公告: 'notice', 會議紀錄: 'notice', 提案: 'document', 顧客評論: 'document', 公告與電子郵件: 'several', 簡單: 'story', 連載: 'story' }
  for (const [name, kind] of Object.entries(kinds)) expect(kindOf({ translation: `標題（${name}）` })).toBe(kind)
  expect(kindOf({ translation: '標題' })).toBe('story')
})

function blocks(kind: string, texts: string[], own = false) {
  return sheets(kind, texts, own).flatMap(blocksOf).map(({ first, shapes, isOnEnvelope }) => ({ first, size: shapes.length, isOnEnvelope }))
}

test('a greeting goes with the paragraph after it and a signature with the one before it', () => {
  expect(blocks('電子郵件', ['From: Ada Moor. To: Mr. Finch.', 'Dear Mr. Finch,', 'It flew away.', 'Please help.', 'Best regards, Ada Moor'])).toEqual([
    { first: 0, size: 1, isOnEnvelope: true },
    { first: 1, size: 2, isOnEnvelope: false },
    { first: 3, size: 2, isOnEnvelope: false },
  ])
  expect(blocks('感謝信', ['Dear Ms. Finch,', 'Thank you.', 'Yours sincerely, Ada Moor'])).toEqual([{ first: 0, size: 3, isOnEnvelope: false }])
})

test('header lines of an own letter share one block, and other kinds keep every paragraph apart', () => {
  expect(blocks('', ['From: Ada', 'To: Ben', 'Hi Ben,', 'See you there.'], true)).toEqual([
    { first: 0, size: 2, isOnEnvelope: true },
    { first: 2, size: 2, isOnEnvelope: false },
  ])
  expect(blocks('公告', ['The pond is closed.', 'Come back soon.'])).toHaveLength(2)
})

test('each part of a paragraph is found at its own place, even when words repeat', () => {
  const text = 'Text 2: A note. From: Dear Lamps. To: Lamps. Dear Lamps, Lamps are late.'
  const [{ shapes }] = sheetsOf({ translation: '燈（信）', own: false, paragraphs: [{ text }] })
  const { heading, fields, greeting, body } = placesIn(text, shapes[0])
  const read = ({ start, end }: { start: number; end: number }) => text.slice(start, end)
  expect([heading, ...fields, greeting, body].map(read)).toEqual(['Text 2: A note.', 'Dear Lamps', 'Lamps', 'Dear Lamps,', 'Lamps are late.'])
  expect(body.end).toBe(text.length)
})
