import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, onTestFinished, test, vi } from 'vitest'
import type { StudiedWord } from '@/features/book/api'
import { rememberStarted } from '@/features/book/reading-place'
import { answer, keepPractice, readingPath, startPractice } from '@/features/learned/kept-practice'
import { word, summary, replies, requests, changesSent, answersCounted, open, pastDoubleTap, quizStory } from './app-test-kit'
import { keep } from '@/lib/kept-today'
import { saveLater, waitingCount } from '@/lib/outbox'

const clozeEntries = [
  ['bakery', '麵包店', 'The bakery opened late.'],
  ['ladder', '梯子', 'Tom needed a ladder.'],
  ['lantern', '燈籠', 'He lit a lantern.'],
  ['pillow', '枕頭', 'His pillow was cold.'],
  ['harvest', '收成', 'He dreamed of the harvest.'],
]

const clozeWords = clozeEntries.map(([headword, meaning], index) => ({ ...word, id: 30 + index, headword, senses: [{ partOfSpeech: '名', meaning }], status: 'learning', known: false, dueInDays: 3 }))

const clozeExtras = ['raft 木筏', 'velvet 天鵝絨'].map((entry, index) => ({ ...clozeWords[0], id: 40 + index, headword: entry.split(' ')[0], senses: [{ partOfSpeech: '名', meaning: entry.split(' ')[1] }] }))

const clozeStory = { ...quizStory, questions: [], paragraphs: clozeEntries.map(([headword, , text]) => ({ text, translation: `${headword} 這段的中文`, focus: [headword] })) }

function offerCloze() {
  replies['GET /api/readings/3'] = [{ status: 200, body: clozeStory }]
  replies['PUT /api/readings/3/finished'] = [{ status: 204 }]
  replies['GET /api/readings/3/words'] = [{ status: 200, body: { words: clozeWords } }]
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: [...clozeWords, ...clozeExtras], readings: [] } }]
}

async function fillBlank(number: number, form: string) {
  await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${number}( .+，填好|，還沒填)的格子$`) }))
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${form}`) }))
}

test('words kept while reading are offered once the day is done', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 0, reviewsInRound: 0, introducedToday: 5, reviewedToday: 5 } }]
  replies['GET /api/saved-words'] = [{ status: 200, body: { words: [{ id: 1, term: 'pen', meaning: '筆', sentence: '', focus: 'pen', isWaiting: true }] } }]
  open('/')
  expect(await screen.findByRole('link', { name: /^練這 1 個/ })).toHaveAttribute('href', '/practice/saved')
})

test('an unfinished practice of a text is offered on the first page', async () => {
  const reading = { id: 3, title: 'A Quiet Morning', translation: '安靜的早晨', page: 9, extra: true, own: false, finished: true }
  const next = { ...reading, id: 4, title: 'A Long Walk', page: 1, finished: false }
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedThroughPage: 8 } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [reading, next] } }]
  keepPractice(readingPath(3), answer(startPractice([{ id: 1 }, { id: 2 }] as StudiedWord[], 'word'), true))
  keepPractice('forgotten', answer(startPractice([{ id: 1 }] as StudiedWord[], 'word'), true))
  open('/')
  expect(await screen.findByRole('heading', { name: '今天的練習' })).toBeInTheDocument()
  expect(await screen.findByRole('link', { name: /接著練習，還剩 2 個/ })).toHaveAttribute('href', '/readings/3/practice')
  expect(screen.getByRole('link', { name: /常忘記的.*還剩 1 個/ })).toHaveAttribute('href', '/practice/forgotten')
  expect(screen.getByRole('link', { name: /A Long Walk/ })).toBeInTheDocument()
})

test('a reading looks up its words in place and shows a translation on request', async () => {
  replies['GET /api/readings/3'] = [
    {
      status: 200,
      body: {
        id: 3,
        title: 'Two Pens',
        translation: '兩枝筆',
        page: 40,
        extra: false,
        finished: false,
        paragraphs: [{ text: 'Pen affairs affect a refillable pen.', translation: '筆的事。', focus: ['refillable', 'affair'] }],
      },
    },
  ]
  const related = { relation: 'derivative', term: 'refillable', partOfSpeech: '形', meaning: '可補充的' }
  replies['GET /api/words?q=refillable'] = [
    { status: 200, body: { words: [{ ...word, headword: 'fill', status: 'new', known: false, dueInDays: null, affix: 'fill', via: related }], similar: false } },
  ]
  open('/readings/3')
  await userEvent.click(await screen.findByRole('button', { name: 'refillable' }))
  expect(await screen.findByText(/可補充的/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '關閉' }))
  expect(screen.queryByText(/可補充的/)).not.toBeInTheDocument()
  await userEvent.click(screen.getByText('Pen'))
  expect(screen.getByRole('region', { name: '查「Pen」' })).toHaveTextContent('筆')
  await userEvent.click(screen.getByRole('button', { name: '關閉' }))
  expect(screen.queryByRole('button', { name: 'affair' })).not.toBeInTheDocument()
  expect(screen.queryByText('筆的事。')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '看翻譯' }))
  expect(screen.getByText('筆的事。')).toBeInTheDocument()
})

test('an extra reading is offered once its words are learned, until it is finished', async () => {
  const titles = [
    { id: 1, title: 'From The Book', translation: '書裡的', page: 1, extra: false, finished: false },
    { id: 2, title: 'Two Pens', translation: '兩枝筆', page: 5, extra: true, finished: false },
    { id: 3, title: 'Three Pens', translation: '三枝筆', page: 9, extra: true, finished: false },
  ]
  const [, twoPens, threePens] = titles
  const finished = { ...twoPens, finished: true }
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedThroughPage: 8 } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: titles } }, { status: 200, body: { readings: [finished, threePens] } }]
  const paragraphs = [{ text: 'Two refillable pens.', translation: '兩枝筆。', focus: ['refillable'] }]
  replies['GET /api/readings/2'] = [{ status: 200, body: { ...twoPens, paragraphs } }, { status: 200, body: { ...finished, paragraphs } }]
  replies['GET /api/readings/2/words'] = [{ status: 200, body: { words: [{ ...word, status: 'learning', known: false, dueInDays: 7 }] } }]
  replies['PUT /api/readings/2/finished'] = [{ status: 204 }]
  open('/')
  await userEvent.click(await screen.findByRole('link', { name: /Two Pens/ }))
  await userEvent.click(await screen.findByRole('button', { name: '讀完了' }))
  await userEvent.click(await screen.findByRole('link', { name: /^練習這篇的單字/ }))
  await userEvent.click(await screen.findByRole('button', { name: /^看英文，想意思/ }))
  expect(screen.getByRole('heading', { name: 'refillable' })).toBeInTheDocument()
  await userEvent.keyboard(' ')
  await userEvent.keyboard('1')
  await userEvent.click(screen.getByRole('link', { name: '離開，進度已保留' }))
  await userEvent.click(await screen.findByRole('link', { name: '回到今天' }))
  await screen.findByRole('link', { name: '開始' })
  expect(screen.getByRole('link', { name: /Two Pens/ })).toHaveAttribute('href', '/readings/2/practice')
})

test('an article that is no longer there leads back instead of asking to try again', async () => {
  replies['GET /api/readings/9'] = [{ status: 404, body: { detail: '找不到這個內容。' } }]
  open('/readings/9')
  expect(await screen.findByText('找不到這個內容。')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '回到今天' })).toHaveAttribute('href', '/')
  expect(screen.queryByRole('button', { name: '再試一次' })).not.toBeInTheDocument()
})

test('the serial goes on with the next episode, then tells how many words are left until the one after it', async () => {
  const episode = (id: number, number: number, page: number, finished: boolean) => ({ id, title: `The Lamp ${number}`, translation: `燈 ${number}：門（連載）`, page, extra: true, own: false, finished, wordsLeft: id === 12 ? 7 : 0 })
  const paragraphs = [{ text: 'A door closed.', translation: '門關上了。', focus: [] }]
  const readings = (first: boolean, second: boolean) => ({ status: 200, body: { readings: [episode(10, 1, 2, first), episode(11, 2, 5, second), episode(12, 3, 9, false)] } })
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedThroughPage: 6 } }]
  replies['GET /api/readings'] = [readings(false, false), readings(true, false), readings(true, true)]
  for (const [id, number, page] of [[10, 1, 2], [11, 2, 5]]) {
    replies[`GET /api/readings/${id}`] = [{ status: 200, body: { ...episode(id, number, page, false), paragraphs } }, { status: 200, body: { ...episode(id, number, page, true), paragraphs } }]
    replies[`GET /api/readings/${id}/words`] = [{ status: 200, body: { words: [] } }]
    replies[`PUT /api/readings/${id}/finished`] = [{ status: 204 }]
  }
  open('/')
  expect(await screen.findByRole('link', { name: /The Lamp 1 讀第 1 集/ })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: /The Lamp 1/ }))
  await userEvent.click(await screen.findByRole('button', { name: '讀完了' }))
  await userEvent.click(await screen.findByRole('link', { name: /The Lamp 2/ }))
  expect(screen.queryByText(/再學/)).not.toBeInTheDocument()
  await screen.findByRole('heading', { name: 'The Lamp 2' })
  await pastDoubleTap()
  await userEvent.click(await screen.findByRole('button', { name: '讀完了' }))
  expect(await screen.findByText('連載小說第 3 集：再學 7 個單字就能讀')).toBeInTheDocument()
  expect(await screen.findByRole('link', { name: '再看第 1 集' })).toHaveAttribute('href', '/readings/10')
})

test('the book lists the serial only as far as the next episode, which waits for its words', async () => {
  const episode = (number: number, page: number, finished: boolean) => ({ id: number, title: `The Lamp ${number}`, translation: `燈 ${number}：第 ${number} 扇門（連載）`, page, extra: true, own: false, finished, wordsLeft: finished ? 0 : 7 * number })
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedThroughPage: 3 } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [episode(1, 2, true), episode(2, 5, false), episode(3, 9, false)] } }]
  open('/book')
  await userEvent.click(await screen.findByRole('button', { name: /^連載小說/ }))
  expect(screen.getByText('讀過 1 / 3 篇')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /The Lamp 1/ })).toBeInTheDocument()
  expect(screen.getByText('再學 14 個單字就能讀')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /The Lamp 2/ })).not.toBeInTheDocument()
  expect(screen.queryByText(/The Lamp 3/)).not.toBeInTheDocument()
  expect(screen.getByText('還有 1 集')).toBeInTheDocument()
})

test('a finished day suggests only the next episode, and it moves down once another practice is asked for', async () => {
  const story = (id: number, title: string, page: number, translation: string) => ({ id, title, translation, page, extra: true, own: false, finished: false })
  const done = { ...summary, reviewsInRound: 0, reviewsDue: 0, newInRound: 0, toRecall: 0, repeatsInRound: 0, introducedToday: 5 }
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedThroughPage: 3 } }, { status: 200, body: { ...done, learnedThroughPage: 6, forgottenCount: 4 } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [story(1, 'First Rain', 2, '第一場雨'), story(2, 'Late Snow', 5, '遲來的雪'), story(3, 'The Lamp 1', 6, '燈 1：門（連載）')] } }]
  const page = open('/')
  expect(await screen.findByRole('link', { name: /First Rain/ })).toBeInTheDocument()
  page.unmount()
  open('/')
  expect(await screen.findByRole('link', { name: /^讀第 1 集/ })).toHaveAttribute('href', '/readings/3')
  expect(screen.queryByRole('link', { name: /First Rain/ })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /The Lamp 1/ })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '推薦別的' }))
  expect(screen.getByRole('link', { name: /The Lamp 1 讀第 1 集/ })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /The Lamp 1/ })).toHaveAttribute('href', '/readings/3')
})

test('an episode put off today is not offered in its place again, and one already begun is not offered twice', async () => {
  const episode = { id: 3, title: 'The Lamp 1', translation: '燈 1：門（連載）', page: 2, extra: true, own: false, finished: false }
  const other = { ...episode, id: 1, title: 'First Rain', translation: '第一場雨' }
  const done = { ...summary, reviewsInRound: 0, reviewsDue: 0, newInRound: 0, toRecall: 0, repeatsInRound: 0, introducedToday: 5, learnedThroughPage: 6 }
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedThroughPage: 6 } }, { status: 200, body: done }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [episode, other] } }]
  const page = open('/')
  await userEvent.click(await screen.findByRole('button', { name: '換一篇' }))
  expect(screen.getByRole('link', { name: /First Rain/ })).toBeInTheDocument()
  expect(localStorage.getItem('passed-stories')).toBeNull()
  page.unmount()
  rememberStarted(3)
  open('/')
  expect(await screen.findByRole('link', { name: /^接著讀第 1 集/ })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /The Lamp 1/ })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /^讀第 1 集/ })).not.toBeInTheDocument()
})

test('the words left before an episode are counted again once the round is saved', async () => {
  const episode = { id: 2, title: 'The Lamp 2', translation: '燈 2：門（連載）', page: 5, extra: true, own: false, finished: false, wordsLeft: 14 }
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsInRound: 0, reviewsDue: 0, newInRound: 0, toRecall: 0, repeatsInRound: 0, introducedToday: 5, learnedThroughPage: 2 } }]
  const read = { ...episode, id: 1, title: 'The Lamp 1', page: 1, finished: true, wordsLeft: 0 }
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [read, episode] } }, { status: 200, body: { readings: [read, { ...episode, wordsLeft: 12 }] } }]
  replies['PUT /api/reviews'] = [{ status: 204 }]
  open('/')
  await screen.findByText(/再學 14 個/)
  act(() => saveLater('/reviews/1', 'PUT', {}))
  expect(await screen.findByText(/再學 12 個/)).toBeInTheDocument()
})

test('without a summary the next episode stays closed', async () => {
  const episode = { id: 2, title: 'The Lamp 2', translation: '燈 2：門（連載）', page: 5, extra: true, own: false, finished: false, wordsLeft: 14 }
  replies['GET /api/summary'] = [{ status: 503, body: {} }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [episode] } }]
  open('/book')
  await userEvent.click(await screen.findByRole('button', { name: /^連載小說/ }))
  expect(screen.getByText('再學 14 個單字就能讀')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /The Lamp 2/ })).not.toBeInTheDocument()
})

test('a tapped book word starts with the meaning it has in that sentence', async () => {
  const paragraphs = [{ text: 'Sue bought a refillable pen.', translation: '蘇買了一枝可再裝的筆。', focus: ['refillable'] }]
  const senses = [{ partOfSpeech: '形', meaning: '免費續杯的；可再裝的' }]
  replies['GET /api/readings/9'] = [{ status: 200, body: { id: 9, title: 'A Pen', translation: '一枝筆', page: 1, extra: true, own: false, finished: false, paragraphs } }]
  replies['GET /api/words?q=refillable'] = [{ status: 200, body: { words: [{ ...word, senses, affix: 're-', status: 'learning', dueInDays: 3 }] } }]
  open('/readings/9')
  await userEvent.click(await screen.findByRole('button', { name: 'refillable' }))
  expect(await screen.findByText('可再裝的')).toBeInTheDocument()
  expect(screen.getByText('其他意思：免費續杯的')).toBeInTheDocument()
})

test('practice after a pasted article asks the learned and the kept words, not the ones still to come', async () => {
  const learned = { ...word, status: 'learning', known: false, dueInDays: 3 }
  const later = { ...word, id: 8, headword: 'replayable', status: 'new', known: false, dueInDays: null }
  const text = 'My pens are refillable. The tapes are replayable.'
  replies['GET /api/readings/9'] = [{ status: 200, body: { id: 9, title: 'News', translation: '', page: 0, extra: true, own: true, finished: true, paragraphs: [{ text, translation: '', focus: ['refillable', 'replayable'] }] } }]
  replies['GET /api/readings/9/words'] = [{ status: 200, body: { words: [learned, later] } }]
  const kept = (id: number, term: string, sentence: string) => ({ id, term, meaning: '自己寫的意思', sentence, focus: term, isWaiting: true })
  replies['GET /api/saved-words'] = [{ status: 200, body: { words: [kept(1, 'pens', 'My pens are refillable.'), kept(2, 'elsewhere', 'It is elsewhere.')] } }]
  open('/readings/9')
  expect(await screen.findByText(/^這篇有 1 個你學過的單字，\d+ 個還沒學/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'replayable' })).toHaveClass('decoration-dashed')
  expect(screen.getByRole('button', { name: 'refillable' })).not.toHaveClass('decoration-dashed')
  await userEvent.click(screen.getByRole('link', { name: /^練習這篇的單字/ }))
  await userEvent.click(await screen.findByRole('button', { name: /^看英文，想意思/ }))
  expect(screen.getByText('還剩 2 個')).toBeInTheDocument()
  const asked = [screen.getByRole('heading', { level: 1 }).textContent]
  await userEvent.keyboard(' 2')
  asked.push(screen.getByRole('heading', { level: 1 }).textContent)
  expect(asked.toSorted()).toEqual(['pens', 'refillable'])
})

test('the meaning used in the story comes first and is kept that way', async () => {
  const story = { id: 9, title: 'Money', translation: '錢', page: 0, extra: true, own: false, finished: false, paragraphs: [{ text: 'He paid with an old note.', translation: '他用一張舊鈔票付錢。', focus: [] }] }
  replies['GET /api/readings/9'] = [{ status: 200, body: story }]
  replies['GET /api/glosses'] = [{ status: 200, body: { glosses: { note: '筆記；鈔票' } } }]
  replies['PUT /api/saved-words/note'] = [{ status: 204 }]
  const parts = [{ form: 'not', meaning: 'mark', translation: '注意', kind: 'root' }, { form: 'e', meaning: '字尾', kind: 'suffix' }]
  replies['GET /api/split-words'] = [{ status: 200, body: { words: [{ headword: 'note', parts, origin: '寫下來提醒自己注意的，就是筆記。' }] } }]
  open('/readings/9')
  await userEvent.click(await screen.findByText('note'))
  expect(screen.getByText('鈔票').parentElement).toHaveTextContent('鈔票其他意思：筆記')
  expect(await screen.findByText('寫下來提醒自己注意的，就是筆記。')).toBeInTheDocument()
  await userEvent.click(await screen.findByRole('button', { name: '加入練習' }))
  await waitFor(() => expect(requests.find(({ key }) => key === 'PUT /api/saved-words/note')?.body).toMatchObject({ meaning: '鈔票；筆記' }))
})

test('a word learned from the book opens its full explanation instead of being kept twice', async () => {
  const story = { id: 9, title: 'Pens', translation: '筆', page: 0, extra: true, own: false, finished: false, paragraphs: [{ text: 'She refilled the pen. Then a lamp fell.', translation: '她把筆灌滿。', focus: [] }] }
  replies['GET /api/readings/9'] = [{ status: 200, body: story }]
  replies['GET /api/glosses'] = [{ status: 200, body: { glosses: { refill: '再裝滿', lamp: '燈' } } }]
  const found = { ...word, headword: 'refill', status: 'learning', known: false, dueInDays: 7, affix: 're-' }
  replies['GET /api/words?q=refilled'] = [{ status: 200, body: { words: [found], similar: false } }]
  replies['GET /api/words?q=refill'] = [{ status: 200, body: { words: [found], similar: false } }]
  replies['GET /api/words?q=lamp'] = [{ status: 200, body: { words: [{ ...found, headword: 'lampoon', status: 'new', page: 40 }], similar: false } }]
  open('/readings/9')
  await userEvent.click(await screen.findByText('refilled'))
  expect(await screen.findByText('這是書裡的單字，你學過了。')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '加入練習' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '看完整說明' }))
  expect(await screen.findByText('還在複習')).toBeInTheDocument()
  await userEvent.click(screen.getByText('lamp'))
  expect(await screen.findByRole('button', { name: '加入練習' })).toBeInTheDocument()
})

test('a plain word in a pasted article can be kept and practised', async () => {
  const article = { id: 9, title: 'News', translation: '', page: 0, extra: true, own: true, finished: false, paragraphs: [{ text: 'It was late. My pen is refillable.', translation: '', focus: ['refillable'] }] }
  replies['GET /api/readings/9'] = [{ status: 200, body: article }]
  replies['GET /api/readings/9/words'] = [{ status: 200, body: { words: [{ ...word, status: 'learning', known: false, dueInDays: 3 }] } }]
  replies['PUT /api/saved-words/pen'] = [{ status: 204 }]
  replies['PUT /api/saved-words/pen/remembered'] = [{ status: 204 }]
  const saved = { id: 1, term: 'pen', meaning: '筆', sentence: 'My pen is refillable.', focus: 'pen', isWaiting: true }
  replies['GET /api/saved-words'] = [{ status: 200, body: { words: [] } }, { status: 200, body: { words: [saved] } }]
  open('/readings/9')
  expect(await screen.findByText('這篇有 1 個你學過的單字')).toBeInTheDocument()
  await userEvent.click(await screen.findByText('pen'))
  await userEvent.click(await screen.findByRole('button', { name: '加入練習' }))
  expect(screen.getByText(/已加入/)).toBeInTheDocument()
  await waitFor(() => expect(requests.find(({ key }) => key === 'PUT /api/saved-words/pen')?.body).toEqual({ meaning: '筆', sentence: 'My pen is refillable.', focus: 'pen' }))
  cleanup()
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [], lookalikes: [], oftenForgotten: [], recall: { reviewed: 0, remembered: 0 }, recallBefore: { reviewed: 0, remembered: 0 }, firmCount: 0, upcoming: [] } }]
  open('/learned')
  await userEvent.click(await screen.findByRole('button', { name: '清單，再練一次' }))
  expect(screen.getByRole('button', { name: '自己收的單字，1 個' })).toHaveAttribute('aria-expanded', 'true')
  await userEvent.click(screen.getByRole('link', { name: '練習這 1 個' }))
  await userEvent.click(await screen.findByRole('button', { name: /^看中文，想單字/ }))
  await userEvent.keyboard(' ')
  expect(screen.getByText('在文章裡讀到的')).toBeInTheDocument()
  await userEvent.keyboard('2')
  expect(await screen.findByRole('heading', { name: /一次就(記得|猜對)/ })).toBeInTheDocument()
  await waitFor(() => expect(changesSent()).toContain('PUT /api/saved-words/pen/remembered'))
})

test('a story left halfway is offered again where it was left', async () => {
  await pastDoubleTap()
  const titles = [2, 3].map((id) => ({ id, title: `Story ${id}`, translation: '', page: id, extra: true, own: false, finished: false }))
  const paragraphs = ['One.', 'Two.', 'Three.'].map((text) => ({ text, translation: '', focus: [] }))
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedThroughPage: 8 } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: titles } }]
  replies['GET /api/readings/2'] = [{ status: 200, body: { ...titles[0], paragraphs } }]
  localStorage.setItem('reading-2', '1')
  localStorage.setItem('reading-started', '2')
  open('/')
  expect(await screen.findByRole('link', { name: /接著讀$/ })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: /Story 2/ }))
  await screen.findByRole('button', { name: '讀完了' })
  expect(Element.prototype.scrollIntoView).toHaveBeenCalledOnce()
  await userEvent.click(screen.getAllByRole('link', { name: '今天' })[0])
  await userEvent.click(await screen.findByRole('button', { name: '先不讀這篇' }))
  expect(screen.getByRole('link', { name: /讀這篇$/ })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /Story 3/ })).toBeInTheDocument()
  expect(localStorage.getItem('reading-started')).toBeNull()
})

test('a story marked as read by mistake can be opened again', async () => {
  replies['GET /api/readings/3'] = [quizStory, { ...quizStory, finished: true }, quizStory].map((body) => ({ status: 200, body }))
  replies['PUT /api/readings/3/finished'] = [{ status: 204 }]
  replies['DELETE /api/readings/3/finished'] = [{ status: 204 }]
  open('/readings/3')
  await userEvent.click(await screen.findByRole('button', { name: '讀完了' }))
  expect(screen.getByText('讀過了')).toBeInTheDocument()
  expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toEqual([screen.getByRole('region', { name: '讀完了' }).parentElement])
  await userEvent.click(screen.getByRole('button', { name: '復原' }))
  expect(screen.getByText('讀過了')).toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '復原' }))
  expect(screen.getByRole('button', { name: '讀完了' })).toBeInTheDocument()
  expect(Element.prototype.scrollIntoView).toHaveBeenCalledOnce()
  await waitFor(() => expect(changesSent()).toEqual(['PUT /api/readings/3/finished', 'DELETE /api/readings/3/finished']))
  cleanup()
  replies['GET /api/readings/3'] = [{ status: 200, body: { ...quizStory, finished: true } }]
  open('/readings/3')
  expect(await screen.findByText('讀過了')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '復原' })).not.toBeInTheDocument()
})

test('questions left halfway are listed on the start page', async () => {
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [{ ...quizStory, finished: true }] } }]
  replies['GET /api/readings/3'] = [{ status: 200, body: quizStory }]
  replies['PUT /api/readings/3/finished'] = [{ status: 204 }]
  open('/readings/3/questions')
  await screen.findByRole('button', { name: 'Blue' })
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'Blue' }))
  cleanup()
  open('/')
  expect(await screen.findByRole('link', { name: /閱讀測驗做到一半，還剩 1 題/ })).toHaveAttribute('href', '/readings/3/questions')
})

test('the questions about a story can be answered, left for the text and continued', async () => {
  replies['GET /api/readings/3'] = [{ status: 200, body: quizStory }]
  replies['PUT /api/readings/3/finished'] = [{ status: 204 }]
  open('/readings/3')
  expect(await screen.findByRole('button', { name: '讀完了' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: /^閱讀測驗2 題/ }))
  expect(screen.getByRole('heading', { name: 'What color is the pen?' })).toHaveFocus()
  await userEvent.click(screen.getByRole('button', { name: 'Red' }))
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  expect(answersCounted()).toBe(0)
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'Red' }))
  expect(screen.getByRole('status')).toHaveTextContent('答錯了')
  expect(screen.getByRole('status')).toHaveFocus()
  expect(screen.getByLabelText('正確答案').closest('li')).toHaveTextContent('Blue')
  expect(screen.getByLabelText('你選的').closest('li')).toHaveTextContent('Red')
  expect(screen.getByText('第一段說筆是藍色的。')).toBeInTheDocument()
  expect(screen.getAllByRole('paragraph').filter(({ textContent }) => textContent === 'My pen is blue.')).toHaveLength(1)
  await userEvent.click(screen.getByRole('button', { name: '看原文這一段' }))
  expect(screen.getAllByRole('paragraph').filter(({ textContent }) => textContent === 'My pen is blue.')).toHaveLength(2)
  await userEvent.click(screen.getAllByText('pen')[0])
  expect(screen.getByRole('region', { name: '查「pen」' })).toHaveTextContent('筆')
  await waitFor(() => expect(answersCounted()).toBe(1))
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一題' }))
  await userEvent.click(screen.getByRole('button', { name: '看短文' }))
  expect(screen.getByRole('button', { name: '收起短文' })).toHaveAttribute('aria-expanded', 'true')
  await userEvent.click(screen.getByRole('link', { name: '離開，進度已保留' }))
  await userEvent.click(await screen.findByRole('link', { name: /^閱讀測驗還剩 1 題/ }))
  expect(screen.getByRole('heading', { name: 'Where did it fall?' })).toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'Under the desk' }))
  expect(screen.getByRole('status')).toHaveTextContent('答對了')
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '看結果' }))
  expect(screen.getByRole('heading', { name: '2 題答對 1 題' })).toBeInTheDocument()
  expect(screen.getByText('答錯的，3 天後再做一次')).toBeInTheDocument()
  expect(screen.getAllByRole('listitem')).toHaveLength(1)
  expect(screen.getByRole('listitem')).toHaveTextContent('What color is the pen?你選的：Red正確答案：Blue')
  await waitFor(() => expect(answersCounted()).toBe(2))
  expect(changesSent()).toEqual(['PUT /api/readings/3/finished'])
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('link', { name: '回到短文' }))
  await userEvent.click(await screen.findByRole('link', { name: /^閱讀測驗做完了，2 題對 1 題/ }))
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '再做一次' }))
  expect(screen.getByRole('heading', { name: 'What color is the pen?' })).toBeInTheDocument()
  expect(screen.getByText('還剩 2 題')).toBeInTheDocument()
})

test('the explanation of a question about a letter counts from the first paragraph under the envelope', async () => {
  const letter = ['From: Ada Moor. To: Mr. Finch. Subject: Pens', 'Dear Mr. Finch, My pen is blue.', 'It fell under the desk.'].map((text) => ({ text, translation: '', focus: [] }))
  replies['GET /api/readings/3'] = [{ status: 200, body: { ...quizStory, translation: '借筆（電子郵件）', paragraphs: letter, questions: [{ ...quizStory.questions[0], paragraph: 2, explanation: '第二段說筆是藍色的。' }] } }]
  replies['PUT /api/readings/3/finished'] = [{ status: 204 }]
  open('/readings/3/questions')
  await userEvent.click(await screen.findByRole('button', { name: '看短文' }))
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'Blue' }))
  expect(screen.getByText('第一段說筆是藍色的。')).toBeInTheDocument()
  expect(screen.getByRole('region', { name: '短文' }).querySelector('[aria-current]')).toHaveTextContent('Dear Mr. Finch,My pen is blue.')
})

test('a dialogue open beside its questions keeps who says what, and marks the line with the answer', async () => {
  const lines = ['Mia: Where is my pen?', 'Ben: It is under the desk.', 'Mia: Thank you.'].map((text) => ({ text, translation: '', focus: [] }))
  replies['GET /api/readings/3'] = [{ status: 200, body: { ...quizStory, translation: '找筆（對話）', paragraphs: lines, questions: [{ ...quizStory.questions[0], paragraph: 2 }] } }]
  replies['PUT /api/readings/3/finished'] = [{ status: 204 }]
  open('/readings/3/questions')
  await userEvent.click(await screen.findByRole('button', { name: '看短文' }))
  const passage = screen.getByRole('region', { name: '短文' })
  expect(within(passage).getByText('Ben')).toHaveClass('self-end')
  expect(within(passage).getByText('It is under the desk.')).toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'Red' }))
  expect(passage.querySelector('[aria-current]')).toHaveTextContent(/^It is under the desk\.$/)
})

test('the paragraph with the answer is marked in the open text once the question is answered', async () => {
  replies['GET /api/readings/3'] = [{ status: 200, body: quizStory }]
  replies['PUT /api/readings/3/finished'] = [{ status: 204 }]
  open('/readings/3/questions')
  await userEvent.click(await screen.findByRole('button', { name: '看短文' }))
  const text = within(screen.getByRole('region', { name: '短文' }))
  const marked = () => text.getAllByRole('paragraph').filter((paragraph) => paragraph.closest('[aria-current]'))
  expect(marked()).toHaveLength(0)
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'Red' }))
  expect(marked().map(({ textContent }) => textContent)).toEqual(['My pen is blue.'])
  expect(screen.queryByRole('button', { name: '看原文這一段' })).not.toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一題' }))
  expect(marked()).toHaveLength(0)
  expect(screen.getByRole('button', { name: '收起短文' })).toBeInTheDocument()
})

test('questions can be answered from the keyboard and a slip can be undone', async () => {
  replies['GET /api/readings/3'] = [{ status: 200, body: quizStory }]
  replies['PUT /api/readings/3/finished'] = [{ status: 204 }]
  open('/readings/3/questions')
  const pick = async (name: string) => userEvent.keyboard(String(screen.getAllByRole('listitem').findIndex((item) => item.textContent?.endsWith(name)) + 1))
  await screen.findByRole('heading', { name: 'What color is the pen?' })
  await pick('Green')
  expect(screen.getByRole('status')).toHaveTextContent('答錯了')
  await userEvent.keyboard('z')
  await pick('Blue')
  expect(screen.getByRole('status')).toHaveTextContent('答對了')
  await userEvent.keyboard(' ')
  await pick('Under the desk')
  await userEvent.keyboard(' ')
  expect(screen.getByRole('heading', { name: '2 題都答對了' })).toBeInTheDocument()
  await waitFor(() => expect(answersCounted()).toBe(2))
})

test('a text without questions offers none', async () => {
  replies['GET /api/readings/3'] = [{ status: 200, body: { ...quizStory, questions: [] } }]
  open('/readings/3')
  expect(await screen.findByRole('button', { name: '讀完了' })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /測驗/ })).not.toBeInTheDocument()
  cleanup()
  open('/readings/3/questions')
  expect(await screen.findByText('這篇沒有閱讀測驗')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '回到短文' })).toBeInTheDocument()
})

test('the blanks of a story are filled from a word bank, left, checked once and done again', async () => {
  offerCloze()
  open('/readings/3')
  await userEvent.click(await screen.findByRole('link', { name: /^文意選填/ }))
  expect(await screen.findByRole('heading', { name: '文意選填' })).toHaveFocus()
  expect(screen.queryByText('bakery')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '1，還沒填的格子' }))
  expect(screen.getByRole('heading', { name: '第 1 格' })).toHaveFocus()
  expect(within(screen.getByRole('region', { name: '第 1 格' })).getAllByRole('listitem')).toHaveLength(7)
  await userEvent.click(screen.getByRole('button', { name: 'ladder' }))
  expect(screen.getByRole('button', { name: '1，還沒填的格子' })).toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'ladder' }))
  expect(screen.getByRole('button', { name: '1 ladder，填好的格子' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '第 2 格' })).toHaveFocus()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: /^ladder/ }))
  expect(screen.getByRole('status')).toHaveTextContent('第 2 格填了 ladder。第 1 格空出來了。')
  expect(screen.getByRole('button', { name: '1，還沒填的格子' })).toBeInTheDocument()
  await fillBlank(1, 'raft')
  await fillBlank(3, 'lantern')
  await fillBlank(4, 'pillow')
  await userEvent.keyboard('{Escape}')
  await userEvent.click(screen.getByRole('link', { name: /離開/ }))
  await userEvent.click(await screen.findByRole('link', { name: /^文意選填還剩 1 格/ }))
  await screen.findByRole('button', { name: '1 raft，填好的格子' })
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '對答案' }))
  expect(screen.getByText('還有 1 格沒填：第 5 格')).toBeInTheDocument()
  expect(answersCounted()).toBe(0)
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '直接對答案' }))
  expect(screen.getByRole('heading', { name: '5 格答對 3 格' })).toHaveFocus()
  expect(screen.getAllByLabelText('答錯')).toHaveLength(2)
  expect(screen.getAllByText('raft')).toHaveLength(2)
  expect(screen.getByText('（沒填）')).toBeInTheDocument()
  expect(screen.getAllByRole('button', { name: /^第 \d 格，.*正確答案/ })).toHaveLength(2)
  expect(screen.getByRole('button', { name: /^第 5 格，\s*沒填\s*正確答案/ })).toBeInTheDocument()
  await userEvent.click(screen.getAllByRole('button', { name: '看翻譯' })[0])
  expect(screen.getByText('bakery 這段的中文')).toBeInTheDocument()
  await waitFor(() => expect(answersCounted()).toBe(5))
  expect(changesSent()).toEqual(['PUT /api/readings/3/finished'])
  replies['POST /api/reviews'] = [{ status: 204 }]
  await userEvent.click(screen.getByRole('button', { name: '明天複習填錯的 2 個' }))
  expect(await screen.findByText('明天會先複習這幾個')).toBeInTheDocument()
  expect(requests.find(({ key }) => key === 'POST /api/reviews/tomorrow')?.body).toEqual({ wordIds: [30, 34] })
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('link', { name: '回到短文' }))
  await userEvent.click(await screen.findByRole('link', { name: /^文意選填做完了/ }))
  expect(await screen.findByRole('heading', { name: '5 格答對 3 格' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /明天複習/ })).not.toBeInTheDocument()
  expect(answersCounted()).toBe(5)
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '再做一次' }))
  expect(screen.getAllByRole('button', { name: /，還沒填的格子$/ })).toHaveLength(5)
}, 15_000)

test('blanks being filled stay the same when four in the morning passes', async () => {
  vi.useFakeTimers({ now: new Date(2026, 2, 10, 3, 55), toFake: ['Date'] })
  offerCloze()
  open('/readings/3/cloze')
  await screen.findByRole('button', { name: '1，還沒填的格子' })
  await userEvent.click(screen.getByRole('button', { name: '填第 1 格' }))
  await fillBlank(1, 'raft')
  vi.setSystemTime(new Date(2026, 2, 10, 4, 1))
  requests.length = 0
  replies['GET /api/readings/3'] = [{ status: 200, body: { ...clozeStory, liked: true } }]
  act(() => void window.dispatchEvent(new Event('visibilitychange')))
  await waitFor(() => expect(requests.map(({ key }) => key)).toContain('GET /api/readings/3'))
  await pastDoubleTap()
  expect(screen.getByRole('button', { name: '1 raft，填好的格子' })).toBeInTheDocument()
  vi.useRealTimers()
}, 15_000)

test('blanks started again are kept when the words of the last try are scheduled late', async () => {
  offerCloze()
  replies['POST /api/reviews'] = [{ status: 204 }]
  open('/readings/3')
  await userEvent.click(await screen.findByRole('link', { name: /^文意選填/ }))
  await screen.findByRole('button', { name: '填第 1 格' })
  expect(screen.queryByRole('button', { name: '對答案' })).not.toBeInTheDocument()
  await fillBlank(1, 'ladder')
  await userEvent.click(screen.getByRole('button', { name: '關閉' }))
  await pastDoubleTap()
  await userEvent.click(await screen.findByRole('button', { name: '對答案' }))
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '直接對答案' }))
  const answered = globalThis.fetch
  let release = () => {}
  const isAnswered = new Promise<void>((resolve) => (release = resolve))
  vi.stubGlobal('fetch', async (...request: Parameters<typeof fetch>) => {
    if (String(request[0]).endsWith('/reviews/tomorrow')) await isAnswered
    return answered(...request)
  })
  await userEvent.click(screen.getByRole('button', { name: '明天複習填錯的 5 個' }))
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '再做一次' }))
  release()
  await waitFor(() => expect(requests.some(({ key }) => key === 'POST /api/reviews/tomorrow')).toBe(true))
  await pastDoubleTap()
  expect(screen.getAllByRole('button', { name: /，還沒填的格子$/ })).toHaveLength(5)
}, 15_000)

test('a passage can be filled with the number keys', async () => {
  const gaps = [
    { paragraph: 1, answer: 'late', distractors: ['lately', 'later', 'lateness'], explanation: '說明開門的時間。' },
    { paragraph: 2, answer: 'a', distractors: ['an', 'any', 'some'], explanation: '後面是子音開頭。' },
  ]
  replies['GET /api/readings/3'] = [{ status: 200, body: { ...clozeStory, gaps } }]
  open('/readings/3/gaps')
  await userEvent.click(await screen.findByRole('button', { name: '1，還沒填的格子' }))
  await userEvent.keyboard('9')
  expect(screen.getByRole('heading', { name: '第 1 格' })).toBeInTheDocument()
  const second = within(screen.getByRole('region', { name: '第 1 格' })).getAllByRole('button', { name: /^late/ })[1].textContent!.replace(/^\d/, '')
  await userEvent.keyboard('2')
  expect(screen.getByRole('button', { name: `1 ${second}，填好的格子` })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '第 2 格' })).toHaveFocus()
})

test('a passage is offered before reading, filled blank by blank, left, and explained once checked', async () => {
  const gaps = [
    { paragraph: 1, answer: 'late', distractors: ['lately', 'later', 'lateness'], explanation: '說明開門的時間。' },
    { paragraph: 2, answer: 'a', distractors: ['an', 'any', 'some'], explanation: '後面是子音開頭。' },
  ]
  replies['GET /api/readings/3'] = [{ status: 200, body: { ...clozeStory, gaps } }]
  replies['PUT /api/readings/3/finished'] = [{ status: 204 }]
  open('/readings/3')
  const passage = await screen.findByRole('link', { name: '先不看，做段落填空' })
  expect(within(passage).getByText('先填空')).toHaveAttribute('aria-hidden', 'true')
  await userEvent.click(passage)
  expect(await screen.findByRole('heading', { name: '段落填空' })).toHaveFocus()
  await userEvent.click(screen.getByRole('button', { name: '2，還沒填的格子' }))
  act(() => window.history.back())
  await waitFor(() => expect(screen.queryByRole('region', { name: '第 2 格' })).not.toBeInTheDocument())
  expect(screen.getByRole('heading', { name: '段落填空' })).toBeInTheDocument()
  expect(screen.getByText(/The bakery opened/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '1，還沒填的格子' }))
  expect(within(screen.getByRole('region', { name: '第 1 格' })).getAllByRole('listitem')).toHaveLength(4)
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'lately' }))
  expect(screen.getByRole('heading', { name: '第 2 格' })).toHaveFocus()
  await userEvent.keyboard('{Escape}')
  await userEvent.click(screen.getByRole('link', { name: /離開/ }))
  await userEvent.click(await screen.findByRole('link', { name: '接著做段落填空，還剩 1 格' }))
  await screen.findByRole('button', { name: '1 lately，填好的格子' })
  await fillBlank(2, 'a$')
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '對答案' }))
  expect(screen.getByRole('heading', { name: '2 格答對 1 格' })).toHaveFocus()
  expect(screen.getByText('說明開門的時間。')).toBeInTheDocument()
  expect(screen.getByText('後面是子音開頭。')).toBeInTheDocument()
  const missed = screen.getAllByRole('button', { name: /正確答案/ })
  expect(missed).toHaveLength(1)
  expect(missed[0]).toHaveAccessibleName(/^第 1 格，\s*你填：\s*lately\s*正確答案：\s*late$/)
  await userEvent.click(missed[0])
  expect(screen.getByLabelText('答錯').parentElement).toHaveFocus()
  expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts.at(-1)).toBe(document.activeElement)
  await waitFor(() => expect(answersCounted()).toBe(2))
  expect(requests.flatMap(({ key, body }) => (key.includes('/reading-answers/') ? [body] : []))).toEqual([
    { readingId: 3, kind: 'passage-gap', place: 1, isRight: false },
    { readingId: 3, kind: 'passage-gap', place: 2, isRight: true },
  ])
  expect(changesSent()).toEqual(['PUT /api/readings/3/finished'])
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('link', { name: '回到短文' }))
  await userEvent.click(await screen.findByRole('link', { name: '看段落填空的結果' }))
  await pastDoubleTap()
  await userEvent.click(await screen.findByRole('button', { name: '再做一次' }))
  expect(screen.getAllByRole('button', { name: /，還沒填的格子$/ })).toHaveLength(2)
}, 15_000)

test('the word bank is offered once enough words are learned, sooner in an own article', async () => {
  offerCloze()
  replies['GET /api/readings/3/words'] = [{ status: 200, body: { words: clozeWords.map((item, index) => (index === 0 ? { ...item, status: 'new' } : item)) } }]
  open('/readings/3')
  await screen.findByRole('button', { name: '讀完了' })
  await waitFor(() => expect(requests.map(({ key }) => key)).toContain('GET /api/readings/3/words'))
  expect(screen.queryByRole('link', { name: /文意選填/ })).not.toBeInTheDocument()
  expect(screen.queryByText(/你學過的單字/)).not.toBeInTheDocument()
  cleanup()
  open('/readings/3/cloze')
  expect(await screen.findByText(/還湊不出 5 格/)).toBeInTheDocument()
  cleanup()
  offerCloze()
  replies['GET /api/readings/3'] = [{ status: 200, body: { ...clozeStory, own: true } }]
  replies['GET /api/readings/3/words'] = [{ status: 200, body: { words: clozeWords.map((item, index) => (index < 2 ? { ...item, status: 'new' } : item)) } }]
  open('/readings/3')
  expect(await screen.findByText(/這篇有 3 個你學過的單字/)).toBeInTheDocument()
  await userEvent.click(await screen.findByRole('link', { name: /^文意選填/ }))
  expect(await screen.findByText('還剩 3 格')).toBeInTheDocument()
})

test('an article that was not saved is still there after leaving the page', async () => {
  open('/articles/new')
  await userEvent.type(await screen.findByLabelText('內文'), 'The clock tower stopped.')
  cleanup()
  open('/articles/new')
  expect(await screen.findByLabelText('內文')).toHaveValue('The clock tower stopped.')
  await userEvent.click(screen.getByRole('button', { name: '全部清掉' }))
  expect(screen.getByLabelText('內文')).toHaveValue('')
  expect(localStorage.getItem('article-draft')).toBeNull()
})

test('an article is pasted with one tap, or typed when the browser refuses', async () => {
  const readText = vi.fn().mockRejectedValueOnce(new Error('refused')).mockResolvedValueOnce('A Quiet Harbour\n\nThe boats stayed in.')
  open('/articles/new')
  vi.stubGlobal('navigator', Object.create(navigator, { clipboard: { value: { readText } } }))
  await userEvent.type(await screen.findByLabelText('內文'), 'x{Backspace}')
  expect(screen.getByRole('button', { name: '存起來讀' })).toHaveAttribute('data-variant', 'outline')
  fireEvent.click(screen.getByRole('button', { name: '貼上' }))
  await waitFor(() => expect(readText).toHaveBeenCalledOnce())
  await waitFor(() => expect(screen.getByLabelText('內文')).toHaveFocus())
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: '貼上' }))
  await waitFor(() => expect(screen.getByLabelText('內文')).toHaveValue('The boats stayed in.'))
  expect(screen.getByLabelText('標題（可以不填）')).toHaveValue('A Quiet Harbour')
  expect(screen.queryByRole('button', { name: '貼上' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: '存起來讀' })).toHaveAttribute('data-variant', 'default')
  vi.unstubAllGlobals()
})

test('another story can be suggested', async () => {
  const story = { id: 3, title: 'A Quiet Morning', translation: '安靜的早晨', page: 1, extra: true, own: false, finished: false }
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedThroughPage: 8 } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [{ ...story, id: 4, title: 'A Long Walk' }, { ...story, page: 2 }] } }]
  open('/')
  expect(await screen.findByRole('link', { name: /A Quiet Morning/ })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '換一篇' }))
  expect(screen.getByRole('link', { name: /A Long Walk/ })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /A Quiet Morning/ })).not.toBeInTheDocument()
})

test('a finished story leads to the next one and can be searched for', async () => {
  const story = { id: 3, title: 'A Quiet Morning', translation: '安靜的早晨', page: 1, extra: true, own: false, finished: false }
  const later = { ...story, id: 4, title: 'A Long Walk', translation: '長長的散步', page: 2 }
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedThroughPage: 8 } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [{ ...story, finished: true }, later] } }]
  replies['GET /api/readings/3'] = [{ status: 200, body: { ...story, finished: true, paragraphs: [{ text: 'Quiet.', translation: '安靜。', focus: [] }] } }]
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [] } }]
  replies[`GET /api/words?q=${encodeURIComponent('散步')}`] = [{ status: 200, body: { words: [], similar: false } }]
  open('/readings/3')
  expect(await screen.findByRole('link', { name: /A Long Walk/ })).toHaveAttribute('href', '/readings/4')
  cleanup()
  open('/book')
  await userEvent.type(await screen.findByRole('searchbox', { name: '搜尋單字' }), '散步')
  expect(await screen.findByRole('heading', { name: '短文' })).toBeInTheDocument()
  expect(screen.queryByText(/這本書裡找不到/)).not.toBeInTheDocument()
})

const forgottenStory = {
  id: 3,
  title: 'Two Pens',
  translation: '兩枝筆',
  page: 5,
  extra: true,
  own: false,
  finished: false,
  paragraphs: [
    { text: 'It was a cold day.', translation: '那天很冷。', focus: [] },
    { text: 'Her pens were refillable.', translation: '她的筆可以補充。', focus: ['refillable'] },
  ],
}

test('a story names the words forgotten lately, before and after reading', async () => {
  const studied = { ...word, status: 'learning', known: false, dueInDays: 3 }
  replies['GET /api/readings/3'] = [{ status: 200, body: forgottenStory }, { status: 200, body: { ...forgottenStory, finished: true } }]
  replies['GET /api/readings/3/words'] = [{ status: 200, body: { words: [{ ...studied, forgottenLately: true }, { ...studied, id: 8, headword: 'replayable', forgottenLately: false }] } }]
  replies['PUT /api/readings/3/finished'] = [{ status: 204 }]
  open('/readings/3')
  const before = await screen.findByRole('region', { name: '這兩週忘過的' })
  expect(within(before).getAllByRole('button').map((button) => button.textContent)).toEqual(['refillable'])
  await userEvent.click(screen.getByRole('button', { name: '讀完了' }))
  expect(await screen.findByRole('region', { name: '再看一眼這兩週忘過的' })).toHaveTextContent(word.senses[0].meaning)
})

test('only the words forgotten lately stand out in the text, in any of their forms', async () => {
  const studied = { ...word, status: 'learning', known: false, dueInDays: 3 }
  const paragraphs = [{ text: 'He played and refilled it.', translation: '他玩過也補滿了。', focus: ['played', 'refilled'] }]
  replies['GET /api/readings/3'] = [{ status: 200, body: { ...forgottenStory, paragraphs } }]
  replies['GET /api/readings/3/words'] = [{ status: 200, body: { words: [{ ...studied, headword: 'refill', forgottenLately: true }, { ...studied, id: 8, headword: 'play', forgottenLately: false }] } }]
  open('/readings/3')
  expect(await screen.findByRole('button', { name: 'refilled' })).toHaveClass('font-bold', 'underline', 'decoration-2')
  const other = screen.getByRole('button', { name: 'played' })
  expect(other).toHaveClass('underline', 'decoration-1')
  expect(other).not.toHaveClass('font-bold')
})

test('a word in another form is titled once, with the form that was tapped beside it', async () => {
  replies['GET /api/readings/3'] = [{ status: 200, body: { ...forgottenStory, paragraphs: [{ text: 'He refilled it.', translation: '他補滿了。', focus: ['refilled'] }] } }]
  replies['GET /api/words?q=refilled'] = [{ status: 200, body: { words: [{ ...word, headword: 'refill', status: 'learning', known: false, dueInDays: 3, affix: 'fill', via: null }], similar: false } }]
  open('/readings/3')
  await userEvent.click(await screen.findByRole('button', { name: 'refilled' }))
  const lookup = await screen.findByRole('region', { name: '查「refilled」' })
  expect(await within(lookup).findByRole('heading', { name: 'refill' })).toBeInTheDocument()
  expect(within(lookup).getAllByRole('heading', { level: 2 })).toHaveLength(1)
  expect(within(lookup).getByText('refilled')).toBeInTheDocument()
})

test('a word lists the other stories that use it', async () => {
  const title = (id: number, name: string, finished: boolean) => ({ id, title: name, translation: '短文', page: 5, extra: true, own: false, finished })
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [title(3, 'Two Pens', false), title(4, 'Old Ink', true), title(5, 'No Pens', false)] } }]
  const story = { readingId: 3, title: 'Two Pens', text: 'Her pens were refillable.', focus: ['refillable'], paragraphTranslation: '她的筆可以補充。' }
  replies['GET /api/words?q=refillable'] = [{ status: 200, body: { words: [{ ...word, story, storyIds: [3, 4], status: 'learning', known: false, dueInDays: 3, affix: 'fill', via: null }], similar: false } }]
  open('/book?q=refillable')
  await userEvent.click(await screen.findByText('refillable'))
  await userEvent.click(await screen.findByText('還有 1 篇短文用到這個單字'))
  expect(screen.getByRole('link', { name: /Old Ink.*讀過了/ })).toHaveAttribute('href', '/readings/4')
  expect(screen.queryByRole('link', { name: /No Pens/ })).not.toBeInTheDocument()
})

test('finished stories fold away once the list is long', async () => {
  const titles = Array.from({ length: 11 }, (_, index) => ({ id: index + 1, title: `Story ${index + 1}`, translation: '短文', page: 1, extra: false, own: true, finished: index < 2 }))
  replies['GET /api/readings'] = [{ status: 200, body: { readings: titles } }]
  open('/book')
  await userEvent.click(await screen.findByRole('button', { name: /^我的文章/ }))
  const folded = await screen.findByText('讀過的 2 篇')
  expect(screen.getAllByRole('link', { name: /^Story/ })).toHaveLength(9)
  await userEvent.click(folded)
  await waitFor(() => expect(screen.getAllByRole('link', { name: /^Story/ })).toHaveLength(11))
})

test('stories that wait for later pages fold away behind the ones that can be read now', async () => {
  const titles = Array.from({ length: 11 }, (_, index) => ({ id: index + 1, title: `Story ${index + 1}`, translation: '短文', page: index + 1, extra: true, own: false, finished: false }))
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedThroughPage: 8 } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: titles } }]
  open('/book')
  await userEvent.click(await screen.findByRole('button', { name: /^延伸短文/ }))
  const later = await screen.findByText('之後再讀的 3 篇')
  expect(screen.getAllByRole('link', { name: /^Story .*現在就能讀/ })).toHaveLength(8)
  await userEvent.click(later)
  expect(await screen.findByRole('link', { name: /^Story 9.*學完第 9 頁再讀/ })).toBeInTheDocument()
})

test('the stories start with the one to read next, which is the one left halfway', async () => {
  const titles = [1, 2].map((id) => ({ id, title: `Story ${id}`, translation: '短文', page: id, extra: true, own: false, finished: false, wordCount: 120, questionCount: 4 }))
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedThroughPage: 8 } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: titles } }]
  open('/book')
  const next = within(await screen.findByRole('region', { name: '接下來讀' }))
  expect(next.getByText('Story 2')).toBeInTheDocument()
  expect(next.getByRole('link', { name: '讀這篇' }).parentElement).toHaveTextContent('約 120 字，有閱讀測驗 4 題')
  expect(next.getByRole('link', { name: '讀這篇' })).toHaveAttribute('href', '/readings/2')
  cleanup()
  localStorage.setItem('reading-started', '1')
  localStorage.setItem('reading-1', '1')
  open('/book')
  expect(within(await screen.findByRole('region', { name: '接下來讀' })).getByRole('link', { name: '接著讀' })).toHaveAttribute('href', '/readings/1')
  await userEvent.click(screen.getByRole('button', { name: /^延伸短文/ }))
  expect(await screen.findByRole('link', { name: /^Story 1.*讀到一半/ })).toBeInTheDocument()
})

test('a story in the list tells how many answers were right the first time', async () => {
  const letter = { id: 4, title: 'Lift Repairs', translation: '電梯維修（公告）', page: 1, extra: true, own: false, finished: true, questionCount: 4, questionsRight: 3, gapCount: 3 }
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [letter] } }]
  open('/book')
  await userEvent.click(await screen.findByRole('button', { name: /^信件與公告/ }))
  expect(await screen.findByRole('link', { name: /閱讀測驗 4 題，第一次對 3 題.*段落填空 3 格/ })).toBeInTheDocument()
})

test('what is left to do after a story is listed with counts, and what was done before is ticked with its score', async () => {
  const gaps = [{ paragraph: 1, answer: 'blue', distractors: ['bluely', 'blues', 'blued'], explanation: '形容筆。' }]
  replies['GET /api/readings/3'] = [{ status: 200, body: { ...quizStory, finished: true, gaps, questionsRight: 1 } }]
  replies['GET /api/readings/3/words'] = [{ status: 200, body: { words: [{ ...word, status: 'learning', known: false, dueInDays: 3 }] } }]
  keep('practices-done', ['/readings/3'])
  open('/readings/3')
  expect(await screen.findByRole('link', { name: '閱讀測驗做完了，2 題對 1 題' })).toHaveTextContent('1 / 2')
  expect(screen.getByRole('link', { name: '段落填空1 格' })).toHaveAttribute('href', '/readings/3/gaps')
})

test('a story in the list tells its length, and when it was finished', async () => {
  const stories = [
    { id: 4, title: 'Old Lamp', translation: '舊燈', page: 1, extra: true, own: false, finished: true, finishedAt: '2026-03-01T04:00:00Z', wordCount: 84 },
    { id: 5, title: 'New Lamp', translation: '新燈', page: 2, extra: true, own: false, finished: false, wordCount: 262, opening: '燈是新的。' },
  ]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: stories } }]
  open('/book')
  await userEvent.click(await screen.findByRole('button', { name: /^延伸短文/ }))
  const old = await screen.findByRole('link', { name: /^Old Lamp.*約 80 字.*3 月 1 日（日）讀完/ })
  expect(old).toHaveTextContent('3/1')
  expect(old.querySelector('[data-length]')).toHaveAttribute('data-length', '1')
  const fresh = screen.getByRole('link', { name: /^New Lamp.*燈是新的。.*約 260 字/ })
  expect(fresh.querySelector('[data-length]')).toHaveAttribute('data-length', '3')
})

test('going back finds the list as it was left', async () => {
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [forgottenStory] } }]
  replies['GET /api/readings/3'] = [{ status: 200, body: forgottenStory }]
  open('/book')
  const list = () => screen.getByRole('button', { name: /^延伸短文/ })
  await screen.findByRole('button', { name: /^延伸短文/ })
  expect(list()).toHaveAttribute('aria-expanded', 'false')
  await userEvent.click(screen.getByRole('button', { name: /^延伸短文/ }))
  await waitFor(() => expect(list()).toHaveAttribute('aria-expanded', 'true'))
  await userEvent.click(screen.getByRole('link', { name: /Two Pens/ }))
  await screen.findByRole('heading', { name: 'Two Pens' })
  const back = screen.getAllByRole('link', { name: '全書' }).at(-1) as HTMLElement
  await userEvent.click(back)
  await screen.findByRole('button', { name: /^延伸短文/ })
  expect(list()).toHaveAttribute('aria-expanded', 'true')
})

test('an article without words from the book offers no word practice', async () => {
  replies['GET /api/readings/9'] = [{ status: 200, body: { id: 9, title: 'Note', translation: '', page: 0, extra: true, own: true, finished: true, paragraphs: [{ text: 'It was late.', translation: '', focus: [] }] } }]
  replies['GET /api/readings/9/words'] = [{ status: 200, body: { words: [] } }]
  open('/readings/9')
  expect(await screen.findByText('讀過了')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /^練習這篇的單字/ })).not.toBeInTheDocument()
})

test('a story whose questions are half answered is listed once', async () => {
  const titles = [2, 3].map((id) => ({ id, title: `Story ${id}`, translation: '', page: id, extra: true, own: false, finished: false }))
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedThroughPage: 8 } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: titles } }]
  localStorage.setItem('reading-started', '2')
  keep('reading-questions', { 2: { orders: [[0], [0]], answers: [{ option: 0, answerId: 'a' }], current: 1 } })
  open('/')
  expect(await screen.findByRole('link', { name: /Story 2.*還剩 1 題/ })).toBeInTheDocument()
  expect(screen.getAllByRole('link', { name: /Story 2/ })).toHaveLength(1)
  expect(screen.queryByRole('link', { name: /接著讀$/ })).not.toBeInTheDocument()
})

test('a quiz answered wrong comes back before the day is done, and can wait until tomorrow', async () => {
  const before = new Date(Date.parse(summary.date) - 3 * 86_400_000).toISOString().slice(0, 10)
  const story = (id: number, title: string, rest = {}) => ({ id, title, translation: '一篇短文', page: 1, extra: true, own: false, finished: false, ...rest })
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedThroughPage: 3 } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [story(1, 'First Rain'), story(2, 'Old Bridge', { finished: true, missedOn: before, questionsMissed: 1 })] } }]
  const page = open('/')
  const redo = await screen.findByRole('link', { name: /Old Bridge.* 再做一次$/ })
  expect(redo).toHaveAttribute('href', '/readings/2/questions')
  expect(redo).toHaveAccessibleDescription('閱讀測驗上次錯了 1 題')
  expect(screen.queryByRole('link', { name: /First Rain/ })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '今天先不做' }))
  expect(screen.getByRole('link', { name: /First Rain/ })).toBeInTheDocument()
  page.unmount()
  open('/')
  expect(await screen.findByRole('link', { name: /First Rain/ })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /Old Bridge/ })).not.toBeInTheDocument()
})

test('the next episode is what someone sees on coming back, before a quiz answered wrong', async () => {
  const before = new Date(Date.parse(summary.date) - 3 * 86_400_000).toISOString().slice(0, 10)
  const episode = (number: number, rest = {}) => ({ id: number, title: `The Lamp ${number}`, translation: `燈 ${number}：門（連載）`, page: number, extra: true, own: false, finished: false, ...rest })
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedThroughPage: 3 } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [episode(1, { finished: true, missedOn: before, questionsMissed: 1 }), episode(2)] } }]
  open('/')
  expect(await screen.findByRole('link', { name: /The Lamp 2 讀第 2 集/ })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /再做一次$/ })).not.toBeInTheDocument()
})

test('a finished day looks ahead to the episode that tomorrow opens', async () => {
  const episode = (number: number, rest = {}) => ({ id: number, title: `The Lamp ${number}`, translation: `燈 ${number}：門（連載）`, page: number * 4, extra: true, own: false, finished: false, ...rest })
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedThroughPage: 4, newPerDay: 10, reviewsDue: 0, reviewsInRound: 0, newInRound: 0, reviewedToday: 4 } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [episode(1, { finished: true }), episode(2, { wordsLeft: 6 })] } }]
  open('/')
  expect(await screen.findByText('明天學完新單字，就能讀連載小說第 2 集')).toBeInTheDocument()
  expect(screen.queryByText(/再學 6 個單字就能讀/)).not.toBeInTheDocument()
})

test('rereading the serial goes on with the next episode and folds the story so far', async () => {
  const episode = (number: number, finished: boolean) => ({ id: number, title: `The Lamp ${number}`, translation: `燈 ${number}：門（連載）`, page: number, extra: true, own: false, finished, wordCount: 120 })
  const paragraphs = [{ text: 'The story so far: A door closed.', translation: '前情提要：門關上了。', focus: [] }, { text: 'It opened.', translation: '門開了。', focus: [] }]
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedThroughPage: 9 } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [episode(1, true), episode(2, true), episode(3, true), episode(4, false)] } }]
  for (const number of [1, 2]) {
    replies[`GET /api/readings/${number}`] = [{ status: 200, body: { ...episode(number, true), paragraphs } }]
    replies[`GET /api/readings/${number}/words`] = [{ status: 200, body: { words: [] } }]
  }
  open('/readings/1')
  await screen.findByRole('heading', { name: 'The Lamp 1' })
  expect(screen.getAllByRole('button', { name: '看翻譯' })).toHaveLength(2)
  expect(screen.queryByText(/The Lamp 4/)).not.toBeInTheDocument()
  await userEvent.click(await screen.findByRole('link', { name: /The Lamp 2/ }))
  await screen.findByRole('heading', { name: 'The Lamp 2' })
  expect(screen.getAllByRole('button', { name: '看翻譯' })).toHaveLength(1)
  await userEvent.click(screen.getByRole('button', { name: '看前情提要' }))
  expect(screen.getAllByRole('button', { name: '看翻譯' })).toHaveLength(2)
})

test('a story that was liked is kept in a list of its own', async () => {
  const story = { ...quizStory, finished: true, finishedAt: '2026-12-01T02:00:00Z', readSeconds: 120, wordCount: 100 }
  replies['GET /api/readings/3'] = [{ status: 200, body: story }, { status: 200, body: { ...story, liked: true } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [story] } }, { status: 200, body: { readings: [{ ...story, liked: true }] } }]
  replies['PUT /api/readings/3/liked'] = [{ status: 204 }]
  const page = open('/readings/3')
  expect(await screen.findByText('約 100 字，讀了大約 2 分鐘，每分鐘約 50 字。')).toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '喜歡這篇', pressed: false }))
  expect(await screen.findByRole('button', { name: '喜歡這篇', pressed: true })).toBeInTheDocument()
  expect(changesSent()).toContain('PUT /api/readings/3/liked')
  page.unmount()
  open('/book')
  await userEvent.click(await screen.findByRole('button', { name: /^喜歡的短文/ }))
  expect(screen.getAllByRole('link', { name: new RegExp(story.title) })[0]).toHaveAttribute('href', '/readings/3')
})

test('the record of a day lists the stories read then', async () => {
  localStorage.setItem('time-zone', 'Asia/Taipei')
  const story = (id: number, title: string, finishedAt: string) => ({ id, title, translation: '故事', page: 1, extra: true, own: false, finished: true, wordCount: 205, finishedAt })
  replies['GET /api/history'] = [{ status: 200, body: { today: '2026-12-28', days: [{ date: '2026-12-27', learned: 0, reviewed: 0, read: 1 }, { date: '2026-12-28', learned: 0, reviewed: 0, read: 1 }] } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [story(1, 'First Rain', '2026-12-27T02:00:00Z'), story(2, 'Late Snow', '2026-12-28T02:00:00Z')] } }]
  open('/calendar')
  expect(await screen.findByText(/這個月來了 2 天，讀完 2 篇短文（約 410 字）/)).toBeInTheDocument()
  const total = screen.getByRole('heading', { name: '一共讀完的短文' }).closest('details')!
  expect(total).toHaveTextContent('約 410 字')
  expect(total).not.toHaveTextContent('2 篇')
  await userEvent.click(within(total).getByRole('heading'))
  expect(total).toHaveTextContent('篇數 2 篇')
  await userEvent.click(screen.getByRole('button', { name: /^27 日/ }))
  const list = screen.getByRole('list', { name: '這天讀完的短文' })
  expect(within(list).getByRole('link', { name: /First Rain/ })).toHaveAttribute('href', '/readings/1')
  expect(within(list).queryByRole('link', { name: /Late Snow/ })).not.toBeInTheDocument()
})

test('a story opened from the record leads back to it', async () => {
  localStorage.setItem('time-zone', 'Asia/Taipei')
  const story = { ...forgottenStory, finished: true, finishedAt: '2026-12-28T02:00:00Z' }
  replies['GET /api/history'] = [{ status: 200, body: { today: '2026-12-28', days: [{ date: '2026-12-28', learned: 0, reviewed: 0, read: 1 }] } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [story] } }]
  replies['GET /api/readings/3'] = [{ status: 200, body: story }]
  open('/calendar')
  await userEvent.click(await screen.findByRole('button', { name: '28 日，讀完 1 篇短文' }))
  await userEvent.click(screen.getByRole('link', { name: /Two Pens/ }))
  await screen.findByRole('heading', { name: 'Two Pens' })
  expect(within(screen.getByRole('navigation')).getByRole('link', { name: '紀錄' })).toHaveAttribute('aria-current')
  expect(within(screen.getByRole('main')).getAllByRole('link', { name: '紀錄' })[0]).toHaveAttribute('href', '/calendar')
  expect(within(screen.getByRole('main')).queryByRole('link', { name: '全書' })).not.toBeInTheDocument()
})

test('a day with many stories lists five as links and folds the others', async () => {
  localStorage.setItem('time-zone', 'Asia/Taipei')
  const stories = Array.from({ length: 8 }, (_, index) => ({ id: index + 1, title: `Story ${index + 1}`, translation: '故事', page: 1, extra: true, own: false, finished: true, wordCount: 205, finishedAt: '2026-12-28T02:00:00Z' }))
  replies['GET /api/history'] = [{ status: 200, body: { today: '2026-12-28', days: [{ date: '2026-12-28', learned: 0, reviewed: 0, read: 8 }] } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: stories } }]
  open('/calendar')
  await userEvent.click(await screen.findByRole('button', { name: '28 日，讀完 8 篇短文' }))
  const list = screen.getByRole('list', { name: '這天讀完的短文' })
  expect(within(list).getAllByRole('link')).toHaveLength(5)
  await userEvent.click(screen.getByRole('button', { name: '看其他 3 篇' }))
  expect(within(list).getAllByRole('link')).toHaveLength(8)
  expect(within(list).getAllByRole('link')[5]).toHaveFocus()
  expect(screen.queryByRole('button', { name: /看其他/ })).not.toBeInTheDocument()
})

test('a day keeps its place in the record after its own article is deleted, and counts only what it lists', async () => {
  localStorage.setItem('time-zone', 'Asia/Taipei')
  const story = { id: 2, title: 'Late Snow', translation: '晚雪', page: 1, extra: true, own: false, finished: true, wordCount: 205, finishedAt: '2026-12-28T02:00:00Z' }
  replies['GET /api/history'] = [{ status: 200, body: { today: '2026-12-28', days: [{ date: '2026-12-27', learned: 0, reviewed: 0, read: 1 }, { date: '2026-12-28', learned: 0, reviewed: 0, read: 2 }] } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [story] } }]
  open('/calendar')
  await userEvent.click(await screen.findByRole('button', { name: '28 日，讀完 1 篇短文' }))
  expect(within(screen.getByRole('list', { name: '這天讀完的短文' })).getAllByRole('link')).toHaveLength(1)
  await userEvent.click(screen.getByRole('button', { name: '27 日，有來學習' }))
  expect(screen.getByRole('status')).toHaveTextContent('昨天有來學習')
  expect(screen.queryByRole('list', { name: '這天讀完的短文' })).not.toBeInTheDocument()
})

test.each([
  { now: 60, before: 120, speed: '每分鐘字數100之前50', bars: ['100/100', '50/100'] },
  { now: 120, before: 60, speed: '每分鐘字數 約 50 字', bars: [] },
])('the reading speed is drawn next to the earlier one only when it did not drop', async ({ now, before, speed, bars }) => {
  const stories = Array.from({ length: 20 }, (_, index) => ({ id: index + 1, title: `Story ${index + 1}`, translation: '故事', page: 1, extra: true, own: false, finished: true, wordCount: 100, readSeconds: index < 10 ? before : now, finishedAt: `2026-03-${String(index + 1).padStart(2, '0')}T02:00:00Z` }))
  replies['GET /api/history'] = [{ status: 200, body: { today: '2026-03-21', days: [{ date: '2026-03-20', learned: 0, reviewed: 0, read: 1 }] } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: stories } }]
  open('/calendar')
  const title = await screen.findByRole('heading', { name: '一共讀完的短文' })
  const total = title.closest('details')!
  expect(total).toHaveTextContent('約 2,000 字')
  await userEvent.click(title)
  expect(total).toHaveTextContent(speed)
  expect([...total.querySelectorAll('progress')].map(({ value, max }) => `${value}/${max}`)).toEqual(bars)
})

test('an own article points out a wrong preposition and can be corrected', async () => {
  const own = { id: 3, title: 'Report', translation: '', page: 1, extra: false, own: true, finished: false }
  const slip = { paragraph: 2, start: 3, end: 18, word: 'collaborate', used: 'to', instead: 'with' }
  const wrong = { ...own, paragraphs: [{ text: 'Hello.', translation: '', focus: [] }, { text: 'We collaborated to the team.', translation: '', focus: [] }], slips: [slip] }
  replies['GET /api/readings/3'] = [{ status: 200, body: wrong }, { status: 200, body: wrong }, { status: 200, body: { ...own, paragraphs: [{ text: 'We collaborated with the team.', translation: '', focus: [] }] } }]
  replies['PUT /api/readings/3'] = [{ status: 204 }]
  open('/readings/3')
  expect(await screen.findByText('有 1 處介系詞可能接錯')).toBeInTheDocument()
  expect(screen.getByText('collaborated to').closest('p')).toHaveTextContent('「collaborated to」可能接錯了：collaborate 後面通常接 with，不接 to。')
  await userEvent.click(screen.getByRole('link', { name: '修改這篇' }))
  const text = await screen.findByLabelText('內文')
  expect(text).toHaveValue('Hello.\n\nWe collaborated to the team.')
  await userEvent.clear(text)
  await userEvent.type(text, 'We collaborated with the team.')
  await userEvent.click(screen.getByRole('button', { name: '存起來' }))
  expect(await screen.findByRole('link', { name: '修改這篇' })).toBeInTheDocument()
  expect(screen.queryByText(/可能接錯/)).not.toBeInTheDocument()
})

test('searching in Chinese finds sentences inside the stories', async () => {
  const letter = { id: 3, title: 'A Late Order', translation: '晚到的貨（電子郵件）', page: 1, extra: true, own: false, finished: false }
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [] } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [letter] } }]
  replies[`GET /api/words?q=${encodeURIComponent('延後')}`] = [{ status: 200, body: { words: [], similar: false, passages: [{ readingId: 3, text: 'We must wait a week.', translation: '必須延後一個星期。' }] } }]
  open('/book')
  await userEvent.type(await screen.findByRole('searchbox', { name: '搜尋單字' }), '延後')
  expect(await screen.findByRole('link', { name: /We must wait a week/ })).toHaveAttribute('href', '/readings/3')
  expect(screen.getByText('沒有意思是「延後」的單字，不過下面的短文用到了。')).toBeInTheDocument()
})

test('a sentence of a story can be kept and found again', async () => {
  const letter = { id: 3, title: 'A Late Order', translation: '晚到的貨', page: 1, extra: true, own: false, finished: false }
  const text = 'We are sorry. Your lamps will arrive on Friday.'
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [letter] } }]
  replies['GET /api/readings/3'] = [{ status: 200, body: { ...letter, paragraphs: [{ text, translation: '很抱歉。您的檯燈星期五會到。', focus: [] }] } }]
  open('/readings/3')
  const kept = { id: 'a', text: 'Your lamps will arrive on Friday.', translation: '您的檯燈星期五會到。', source: 'A Late Order' }
  replies['GET /api/kept-sentences'] = [{ status: 200, body: { sentences: [] } }, { status: 200, body: { sentences: [] } }, { status: 200, body: { sentences: [kept] } }]
  await userEvent.click(await screen.findByRole('button', { name: '留下句子' }))
  expect(screen.queryByRole('link', { name: /^留下來的句子/ })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: '留下句子' }).querySelector('svg')).toHaveAttribute('fill', 'none')
  await userEvent.click(screen.getByText('Your lamps will arrive on Friday.'))
  expect(await screen.findByRole('button', { name: /Your lamps will arrive/, pressed: true })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /We are sorry/, pressed: false })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /^留下來的句子/ })).toHaveAttribute('href', '/sentences')
  expect(requests.findLast(({ key }) => key.startsWith('PUT /api/kept-sentences/'))?.body).toEqual({ text: kept.text, translation: kept.translation, source: kept.source })
  cleanup()
  open('/book')
  const stories = (await screen.findByRole('heading', { name: '短文' })).closest('section')!
  expect(await within(stories).findByRole('link', { name: '留下來的句子1 句' })).toHaveAttribute('href', '/sentences')
  expect(screen.getAllByRole('link', { name: /^留下來的句子/ })).toHaveLength(1)
  cleanup()
  open('/sentences')
  expect(await screen.findByText('Your lamps will arrive on Friday.')).toBeInTheDocument()
  expect(screen.getByText('您的檯燈星期五會到。')).toBeInTheDocument()
  expect(await screen.findByRole('link', { name: /^A Late Order/ })).toHaveAttribute('href', '/readings/3')
  replies['GET /api/kept-sentences'] = [{ status: 200, body: { sentences: [] } }]
  await userEvent.click(screen.getByRole('button', { name: '不留這一句了' }))
  expect(await screen.findByText(/按句子旁的書籤/)).toBeInTheDocument()
  replies['GET /api/kept-sentences'] = [{ status: 200, body: { sentences: [kept] } }]
  await userEvent.click(screen.getByRole('button', { name: '復原' }))
  expect(await screen.findByRole('button', { name: '不留這一句了' })).toBeInTheDocument()
  expect(requests.findLast(({ key }) => key === 'PUT /api/kept-sentences/a')?.body).toMatchObject({ text: kept.text })
})

test('a sentence brought back is not shown as dropped by a later search, and the search field stays', async () => {
  const texts = ['one', 'two', 'three', 'four', 'five', 'six']
  const sentences = texts.map((text, index) => ({ id: text, text: `Lamp ${text}.`, translation: '', source: 'lamp', keptAt: `2026-03-0${index + 1}T00:00:00Z` }))
  replies['GET /api/kept-sentences'] = [{ status: 200, body: { sentences } }]
  open('/sentences')
  const [drop] = await screen.findAllByRole('button', { name: '不留這一句了' })
  replies['GET /api/kept-sentences'] = [{ status: 200, body: { sentences: sentences.slice(0, 5) } }]
  await userEvent.click(drop)
  const undo = await screen.findByRole('button', { name: '復原' })
  replies['GET /api/kept-sentences'] = [{ status: 200, body: { sentences } }]
  await userEvent.click(undo)
  const field = screen.getByRole('searchbox')
  await userEvent.type(field, 'Lamp one')
  expect(screen.queryByText('Lamp six.')).not.toBeInTheDocument()
  replies['GET /api/kept-sentences'] = [{ status: 200, body: { sentences: sentences.slice(1) } }]
  await userEvent.click(screen.getByRole('button', { name: '不留這一句了' }))
  expect(await screen.findByRole('button', { name: '復原' })).toBeInTheDocument()
  expect(field).toBeInTheDocument()
})

test('the only sentence found by a search can be brought back after it is dropped', async () => {
  const kept = { id: 'a', text: 'Her lantern is old.', translation: '', source: 'lamp', keptAt: '2026-03-01T00:00:00Z' }
  replies['GET /api/kept-sentences'] = [{ status: 200, body: { sentences: [kept] } }]
  replies['GET /api/words?q=lantern'] = [{ status: 200, body: { words: [], similar: false } }]
  open('/book?q=lantern')
  const drop = await screen.findByRole('button', { name: '不留這一句了' })
  replies['GET /api/kept-sentences'] = [{ status: 200, body: { sentences: [] } }]
  await userEvent.click(drop)
  expect(await screen.findByRole('button', { name: '復原' })).toBeInTheDocument()
  expect(screen.queryByText(/這本書裡找不到/)).not.toBeInTheDocument()
})

test('a kept sentence is copied with one tap', async () => {
  const sentence = (id: number) => ({ id: `s${id}`, text: `Lamp ${id} is on.`, translation: '燈亮著。', source: 'lamp', keptAt: `2026-03-${String(id + 1).padStart(2, '0')}T00:00:00Z` })
  replies['GET /api/kept-sentences'] = [{ status: 200, body: { sentences: Array.from({ length: 31 }, (_, id) => sentence(id)) } }]
  const user = userEvent.setup()
  open('/sentences')
  await user.click((await screen.findAllByRole('button', { name: '複製' }))[0])
  expect(await navigator.clipboard.readText()).toBe('Lamp 30 is on.')
  expect(screen.getByRole('status')).toHaveTextContent('複製好了')
  expect(screen.getByRole('button', { name: '已複製' })).toBeInTheDocument()
  expect(screen.queryByText(/Lamp 0/)).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: '看其他 1 句' }))
  expect(screen.getAllByRole('button', { name: '複製' })).toHaveLength(30)
})

test('a dialogue keeps its words, translations and tools in speech bubbles', async () => {
  const talk = { ...quizStory, questions: [], translation: '借筆（對話）', paragraphs: [
    { text: 'Ann: A refillable pen, please.', translation: '安：請給我可補充的筆。', focus: ['refillable'] },
    { text: 'Clerk: Pen or pencil?', translation: '店員：原子筆還是鉛筆？', focus: [] },
    { text: 'Ann: Pen.', translation: '安：原子筆。', focus: [] },
  ] }
  replies['GET /api/readings/3'] = [{ status: 200, body: talk }]
  replies['GET /api/words?q=refillable'] = [{ status: 200, body: { words: [], similar: false } }]
  open('/readings/3')
  const [first, second] = (await screen.findAllByRole('button', { name: '看翻譯' })).map((cue) => cue.closest('section')!)
  expect(second).toHaveTextContent('Clerk: Pen or pencil?')
  expect(first).toHaveAttribute('data-revealed', 'false')
  await userEvent.click(within(first).getByRole('button', { name: 'refillable' }))
  expect(await screen.findByRole('region', { name: '查「refillable」' })).toBeInTheDocument()
  expect(first).toHaveAttribute('data-revealed', 'false')
  const blank = within(first).getByRole('button', { name: '看翻譯' }).closest('p')!
  await userEvent.click(blank)
  expect(screen.queryByRole('region', { name: '查「refillable」' })).not.toBeInTheDocument()
  expect(first).toHaveAttribute('data-revealed', 'false')
  await userEvent.click(blank)
  expect(first).toHaveAttribute('data-revealed', 'true')
  expect(second).toHaveAttribute('data-revealed', 'false')
  await userEvent.click(within(second).getByRole('button', { name: '看翻譯' }))
  expect(second).toHaveAttribute('data-revealed', 'true')
  expect(within(second).getByText('店員：原子筆還是鉛筆？')).toBeInTheDocument()
  await userEvent.click(within(second).getByRole('button', { name: '收起翻譯' }))
  expect(second).toHaveAttribute('data-revealed', 'false')
})

test('a letter is translated and kept together with its greeting and signature', async () => {
  const letter = { ...quizStory, questions: [], translation: '借筆（電子郵件）', paragraphs: [
    { text: 'From: Ada Moor. To: Mr. Finch.', translation: '寄件人：艾達。', focus: [] },
    { text: 'Dear Mr. Finch,', translation: '芬奇先生您好：', focus: [] },
    { text: 'I found your pen.', translation: '我找到您的筆。', focus: [] },
    { text: 'It is blue.', translation: '它是藍色的。', focus: [] },
    { text: 'Best regards, Ada Moor', translation: '艾達敬上', focus: [] },
  ] }
  replies['GET /api/readings/3'] = [{ status: 200, body: letter }]
  open('/readings/3')
  await screen.findByRole('heading', { name: letter.title })
  const cues = screen.getAllByRole('button', { name: '看翻譯' })
  expect(cues).toHaveLength(3)
  await userEvent.click(cues[1])
  expect(screen.getByText('芬奇先生您好：')).toBeInTheDocument()
  expect(screen.getByText('我找到您的筆。')).toBeInTheDocument()
  expect(screen.queryByText('它是藍色的。')).not.toBeInTheDocument()
  await userEvent.click(screen.getAllByRole('button', { name: '留下句子' })[2])
  expect(screen.getByRole('button', { name: /It is blue\./ })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Best regards, Ada Moor/ })).toBeInTheDocument()
  expect(document.querySelectorAll('[data-paragraph]')).toHaveLength(letter.paragraphs.length)
})

const ownArticle = { id: 3, title: 'My Umbrella', translation: '', page: 0, extra: false, own: true, finished: true, liked: true }

function offerOwnArticle() {
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [ownArticle] } }]
  replies['GET /api/readings/3'] = [{ status: 200, body: { ...ownArticle, paragraphs: [{ text: 'My umbrella is green.', translation: '', focus: [] }] } }]
  replies['DELETE /api/readings/3'] = [{ status: 204 }]
}

async function tapWhenShown(name: string) {
  await screen.findByRole('button', { name })
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name }))
}

async function deleteAndCheckBook() {
  open('/readings/3')
  await tapWhenShown('刪除這篇')
  expect(screen.getByRole('button', { name: '復原' })).toHaveFocus()
  await pastDoubleTap()
  await userEvent.click(within(screen.getByRole('navigation')).getByRole('link', { name: '全書' }))
}

function laterDay() {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 2 * 86_400_000 })
  onTestFinished(() => void vi.useRealTimers())
}

const deletionsSent = () => changesSent().filter((key) => key === 'DELETE /api/readings/3')

test('a deleted article, even the only one, can be brought back from the list, also after a reload', async () => {
  offerOwnArticle()
  await deleteAndCheckBook()
  await screen.findByRole('button', { name: /^我的文章\s*已刪除 1 篇/ })
  cleanup()
  open('/book')
  await userEvent.click(await screen.findByRole('button', { name: /^我的文章/ }))
  expect(screen.queryByRole('link', { name: /My Umbrella/ })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /喜歡的短文/ })).not.toBeInTheDocument()
  await tapWhenShown('復原')
  expect(await screen.findByRole('link', { name: /My Umbrella/ })).toHaveAttribute('href', '/readings/3')
  expect(changesSent()).toEqual([])
})

test('a deleted article opened again shows how to bring it back', async () => {
  offerOwnArticle()
  await deleteAndCheckBook()
  cleanup()
  open('/readings/3')
  await tapWhenShown('復原')
  expect(screen.getByRole('button', { name: '刪除這篇' })).toBeInTheDocument()
  laterDay()
  await pastDoubleTap()
  await userEvent.click(within(screen.getByRole('navigation')).getByRole('link', { name: '全書' }))
  await screen.findByRole('searchbox')
  expect(changesSent()).toEqual([])
})

test('a deleted article reaches the server on a later day, once there is a connection', async () => {
  offerOwnArticle()
  await deleteAndCheckBook()
  await screen.findByRole('button', { name: /^我的文章/ })
  cleanup()
  laterDay()
  const article = replies['GET /api/readings/3']
  replies['GET /api/readings/3'] = [{ status: 503, body: { detail: '暫時沒有回應。' } }]
  open('/book')
  expect(await screen.findByRole('button', { name: /^我的文章\s*已刪除 1 篇/ })).toBeInTheDocument()
  expect(deletionsSent()).toEqual([])
  replies['GET /api/readings/3'] = article
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [] } }]
  fireEvent(window, new Event('online'))
  await waitFor(() => expect(deletionsSent()).toHaveLength(1))
  await waitFor(() => expect(screen.queryByRole('button', { name: /^我的文章/ })).not.toBeInTheDocument())
  fireEvent(window, new Event('online'))
  await waitFor(() => expect(waitingCount()).toBe(0))
  expect(deletionsSent()).toHaveLength(1)
})

test.each([
  ['made longer', 'My umbrella is green and new.'],
  ['corrected without changing its length', 'My umbrella is brown.'],
])('an article %s on another device after it was deleted here is kept', async (_, text) => {
  offerOwnArticle()
  await deleteAndCheckBook()
  cleanup()
  laterDay()
  replies['GET /api/readings/3'] = [{ status: 200, body: { ...ownArticle, paragraphs: [{ text, translation: '', focus: [] }] } }]
  open('/book?list=我的文章')
  expect(await screen.findByRole('link', { name: /My Umbrella/ })).toBeInTheDocument()
  expect(screen.queryByText(/已刪除/)).not.toBeInTheDocument()
  expect(deletionsSent()).toEqual([])
})

test('an article deleted before the text was compared is still deleted on a later day', async () => {
  offerOwnArticle()
  const lengths = ['My Umbrella', 'My umbrella is green.'].map(({ length }) => length).join(' ')
  localStorage.setItem('deleted-articles', JSON.stringify([{ id: 3, day: '2026-01-01', shape: lengths }]))
  open('/book')
  await waitFor(() => expect(deletionsSent()).toHaveLength(1))
})

test('an empty page of kept sentences leads to the story to read next', async () => {
  const story = (id: number, finished: boolean) => ({ id, title: `Story ${id}`, translation: '短文', page: id, extra: true, own: false, finished })
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedThroughPage: 9 } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [story(3, false), story(4, false), story(5, true)] } }]
  open('/sentences')
  expect(await screen.findByRole('link', { name: '讀一篇短文' })).toHaveAttribute('href', '/readings/4')
  cleanup()
  rememberStarted(3)
  open('/sentences')
  expect(await screen.findByRole('link', { name: '接著讀短文' })).toHaveAttribute('href', '/readings/3')
  cleanup()
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [story(5, true)] } }]
  open('/sentences')
  expect(await screen.findByRole('link', { name: '到全書看看' })).toHaveAttribute('href', '/book')
})

test('a story with too few learned words for the word bank leads to another story', async () => {
  offerCloze()
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedThroughPage: 9 } }]
  replies['GET /api/readings/3/words'] = [{ status: 200, body: { words: [] } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [{ ...clozeStory, finished: false }, { id: 4, title: 'Two Boats', translation: '兩艘船', page: 1, extra: true, own: false, finished: false }] } }]
  rememberStarted(3)
  open('/readings/3/cloze')
  expect(await screen.findByRole('link', { name: '讀一篇短文' })).toHaveAttribute('href', '/readings/4')
})
