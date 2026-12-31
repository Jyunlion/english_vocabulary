import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi, onTestFinished } from 'vitest'
import { section, word, summary, noRelatedTerms, replies, requests, changesSent, answersCounted, open, pastDoubleTap, followAnimations, quizStory } from './app-test-kit'
import { doneToday as practicesDone, listeningPath, markDone } from '@/features/learned/kept-practice'
import { keep } from '@/lib/kept-today'

const wordPattern = { phrase: 'refillable at', meaning: '可以在……補充', text: 'The bottle is refillable at the station.', translation: '這個瓶子可以在車站補充。', focus: ['at'], wrong: ['into', 'among', 'over'], again: { text: 'The jug is refillable at home.', translation: '水壺可以在家補充。', focus: ['at'] } }

const noReviews = { reviewed: 0, remembered: 0 }
const learnedLately = { today: '2026-03-10', days: [{ date: '2026-03-09', words: [{ ...word, status: 'learning', known: false, dueInDays: 7 }] }], oftenForgotten: [], lookalikes: [], recall: noReviews, recallBefore: noReviews, firmCount: 0, upcoming: [] }

async function pickClue(name: string | RegExp) {
  await screen.findByRole('heading', { name: '要怎麼練習？' })
  const others = screen.queryByRole('button', { name: /^其他 \d 種練法$/ })
  if (others) await userEvent.click(others)
  await userEvent.click(screen.getByRole('button', { name }))
}

async function openPrepositionPractice() {
  const learned = { ...word, status: 'learning', known: false, dueInDays: 7 }
  const words = [{ ...learned, pattern: wordPattern }, { ...learned, id: 8, headword: 'lamp', pattern: null }, { ...learned, id: 9, headword: 'river' }]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words }], oftenForgotten: [] } }]
  open('/practice/2026-03-09')
  await pickClue(/^選介系詞/)
}

const nearSynonym = {
  difference: '東西用完可以再裝新的',
  text: 'Please bring your refillable bottle.',
  translation: '請帶可以補充的瓶子。',
  focus: ['refillable'],
  again: { text: 'This refillable pen lasts for years.', translation: '這支可以補充的筆能用好幾年。', focus: ['refillable'] },
  others: [{ headword: 'reusable', meaning: '可重複使用的', difference: '同一個東西可以一用再用' }],
}

async function showLists(group: '再練一次' | '換個考法') {
  await userEvent.click(await screen.findByRole('button', { name: `清單，${group}` }))
}

async function openNearSynonymPractice() {
  const learned = { ...word, nearSynonym, status: 'learning', known: false, dueInDays: 7 }
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words: [learned] }], oftenForgotten: [], lookalikes: [], nearSynonyms: [learned], recall: { reviewed: 0, remembered: 0 }, recallBefore: { reviewed: 0, remembered: 0 }, firmCount: 0, upcoming: [] } }]
  open('/learned')
  await showLists('換個考法')
  const list = screen.getByRole('button', { name: '意思相近的，1 個' })
  if (list.getAttribute('aria-expanded') === 'false') await userEvent.click(list)
  expect(await screen.findByText('和 reusable 相近')).toBeInTheDocument()
  await userEvent.click(screen.getAllByRole('link', { name: '練習這 1 個' })[0])
  return screen.findByRole('heading', { name: '意思相近，哪一個才對？' })
}

test('a day without reviews says when learned words come back', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 0, reviewsInRound: 0, newInRound: 0, dueTomorrow: 0, learnedCount: 10, notIntroduced: 0, introducedToday: 0, reviewedToday: 0, toRecall: 0 } }]
  open('/')
  expect(await screen.findByText(/學過的單字快忘記時會再出現/)).toBeInTheDocument()
  cleanup()
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 0, reviewsInRound: 0, newInRound: 0, dueTomorrow: 0, newGoal: 10, notIntroduced: 500, toRecall: 0 } }]
  open('/')
  expect(await screen.findByText(/明天學 10 個新單字/)).toBeInTheDocument()
})

test('an interrupted day shows what is left without mixing just learned words into the reviews', async () => {
  replies['GET /api/summary'] = [
    { status: 200, body: { ...summary, reviewsDue: 0, reviewsInRound: 0, newInRound: 6, toRecall: 4, introducedToday: 4, reviewedToday: 3 } },
  ]
  open('/')
  expect(await screen.findByRole('heading', { name: '學 10 個新單字，其中 4 個看過' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '繼續' })).toBeInTheDocument()
})

test('learned words are listed by day, with the often forgotten ones', async () => {
  replies['GET /api/learned'] = [
    {
      status: 200,
      body: {
        today: '2026-03-10',
        days: [{ date: '2026-03-09', words: [{ ...word, status: 'learning', known: false, dueInDays: 7 }] }],
        oftenForgotten: [{ ...word, status: 'learning', known: false, dueInDays: 7, times: 3 }],
        lookalikes: [{ ...word, id: 8, headword: 'refutable', status: 'learning', known: false, dueInDays: 7, looksLike: 'refillable' }],
        recall: { reviewed: 40, remembered: 36 },
        recallBefore: { reviewed: 20, remembered: 16 },
        sectionsLately: [],
        forgottenLately: [],
        longRecall: { words: 120, longest: 'refutable', longestDays: 74 },
        firmCount: 12,
        upcoming: [{ date: '2026-03-11', count: 4 }],
      },
    },
  ]
  open('/')
  await userEvent.click(await screen.findByRole('link', { name: '練習' }))
  expect(await screen.findByRole('button', { name: '昨天，1 個' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '常忘記的，練習這 1 個' })).toHaveAttribute('href', '/practice/forgotten')
  expect(screen.queryByText('有 3 天忘過')).not.toBeInTheDocument()
  await showLists('再練一次')
  await userEvent.click(screen.getByRole('button', { name: '常忘記的，1 個' }))
  expect(screen.getByText('有 3 天忘過')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '容易搞混的，1 個' }))
  expect(screen.getByText('像 refillable')).toBeInTheDocument()
  expect(screen.queryByText('最近 30 天記得')).not.toBeInTheDocument()
  replies['GET /api/history'] = [{ status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', learned: 1, reviewed: 40 }] } }]
  await userEvent.click(screen.getByRole('link', { name: '30 天記得 90%' }))
  const recall = (await screen.findByRole('heading', { name: '最近 30 天複習時記得' })).closest('details')!
  expect(recall).toHaveTextContent('90%')
  expect(recall).toHaveAttribute('open')
  expect(recall).toHaveTextContent('再前 30 天80%')
  expect(recall).toHaveTextContent('一個月沒看還記得 120 個')
  await waitFor(() => expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toEqual([recall]))
})

test('practicing forgotten words repeats the unsure ones and leaves the reviews alone', async () => {
  const other = { ...word, id: 8, headword: 'reusable' }
  replies['GET /api/learned'] = [
    { status: 200, body: { today: '2026-03-10', days: [], lookalikes: [], oftenForgotten: [word, other].map((item) => ({ ...item, status: 'learning', known: false, dueInDays: 7, times: 2 })) } },
  ]
  replies['POST /api/reviews'] = [{ status: 204 }]
  open('/practice/forgotten')
  await userEvent.click(await screen.findByRole('button', { name: /^看英文，想意思/ }))
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' 1')
  await screen.findByRole('heading', { name: 'reusable' })
  await userEvent.keyboard(' 2')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' 2')
  expect(await screen.findByRole('heading', { name: /一次就(記得|猜對)/ })).toBeInTheDocument()
  await waitFor(() => expect(answersCounted()).toBe(3))
  expect(changesSent()).toEqual([])
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('link', { name: '回到今天' }))
  await userEvent.click(await screen.findByRole('link', { name: '常忘記的這一輪做完了，其中還不熟的有 1 個' }))
  await userEvent.click(await screen.findByRole('button', { name: '明天複習這 1 個' }))
  expect(await screen.findByText('明天會先複習這幾個')).toBeInTheDocument()
  expect(requests.find(({ key }) => key === 'POST /api/reviews/tomorrow')?.body).toEqual({ wordIds: [word.id] })
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '再練這 1 個' }))
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' 1')
  await screen.findByText('refillable')
  await userEvent.keyboard(' 2')
  expect(await screen.findByText('明天會先複習這幾個')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^明天複習/ })).not.toBeInTheDocument()
})

test('only the unsure words that are not already set for tomorrow are offered', async () => {
  const other = { ...word, id: 8, headword: 'reusable' }
  const oftenForgotten = [{ ...word, dueInDays: 1, firstTomorrow: true }, { ...other, dueInDays: 1 }].map((item) => ({ ...item, status: 'learning', known: false, times: 2 }))
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [], lookalikes: [], oftenForgotten } }]
  replies['POST /api/reviews'] = [{ status: 204 }]
  open('/practice/forgotten')
  await userEvent.click(await screen.findByRole('button', { name: /^看英文，想意思/ }))
  for (const [headword, keys] of [['refillable', ' 1'], ['reusable', ' 1'], ['refillable', ' 2'], ['reusable', ' 2']]) {
    await screen.findByRole('heading', { name: headword })
    await userEvent.keyboard(keys)
  }
  expect(await screen.findByText('1 個已經排在明天')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '明天複習其他 1 個' }))
  expect(await screen.findByText('明天會先複習這幾個')).toBeInTheDocument()
  expect(requests.find(({ key }) => key === 'POST /api/reviews/tomorrow')?.body).toEqual({ wordIds: [8] })
})

test('words of a text that are not learned yet are not promised for tomorrow', async () => {
  const unlearned = { ...word, status: 'new', known: false, dueInDays: null }
  replies['GET /api/readings/4'] = [{ status: 200, body: { ...quizStory, id: 4, questions: [] } }]
  replies['GET /api/readings/4/words'] = [{ status: 200, body: { words: [unlearned] } }]
  open('/readings/4/practice')
  await userEvent.click(await screen.findByRole('button', { name: /^看英文，想意思/ }))
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' 1')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' 2')
  expect(await screen.findByRole('heading', { name: '還不熟的 1 個' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /明天複習/ })).not.toBeInTheDocument()
})

test('a finished practice shows what was remembered and leads to another group', async () => {
  const learned = { ...word, status: 'learning', known: false, dueInDays: 7 }
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [], lookalikes: [], oftenForgotten: [{ ...learned, times: 2 }], forgottenLately: [] } }]
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, forgottenCount: 1 } }]
  replies['GET /api/saved-words'] = [{ status: 200, body: { words: [{ id: 1, term: 'pen', meaning: '筆', sentence: '', focus: 'pen', isWaiting: true }] } }]
  open('/practice/forgotten')
  await userEvent.click(await screen.findByRole('button', { name: /^看英文，想意思/ }))
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' 2')
  expect(await screen.findByRole('heading', { name: '1 個都一次就記得了' })).toHaveFocus()
  expect(screen.getByText('一次就記得').parentElement).toHaveTextContent('1一次就記得')
  expect(await screen.findByRole('link', { name: /^練這 1 個/ })).toHaveAttribute('href', '/practice/saved')
  expect(screen.queryByRole('link', { name: /常忘的/ })).not.toBeInTheDocument()
})

test('practicing from a sentence hides the word until the answer is shown', async () => {
  replies['GET /api/learned'] = [
    { status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words: [{ ...word, status: 'learning', known: false, dueInDays: 7 }] }], lookalikes: [], oftenForgotten: [] } },
  ]
  open('/practice/2026-03-09')
  await userEvent.click(await screen.findByRole('button', { name: /^看例句，想單字/ }))
  expect(await screen.findByText('這枝筆可以換筆芯。')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: '空格，r 開頭，10 個字母' })).toBeInTheDocument()
  expect(document.body).not.toHaveTextContent('refillable')
  await userEvent.keyboard(' ')
  expect(screen.getByRole('heading', { name: 'refillable' })).toBeInTheDocument()
})

test('the learned words of one prefix can be practised together', async () => {
  const words = [
    { ...word, status: 'learning', known: false, dueInDays: 7 },
    { ...word, id: 8, headword: 'refit', status: 'learning', known: false, dueInDays: 7 },
    { ...word, id: 9, headword: 'remake', status: 'new', known: false, dueInDays: null },
  ]
  replies['GET /api/sections/1'] = [{ status: 200, body: { id: 1, part: 1, group: '表示「再」的字首', affix: 're-', variants: [], meaning: 'again', words } }]
  open('/book/1')
  await userEvent.click(await screen.findByRole('link', { name: '練習學過的 2 個' }))
  await userEvent.click(await screen.findByRole('button', { name: /^看英文，想意思/ }))
  expect(screen.getByText('還剩 2 個')).toBeInTheDocument()
  await userEvent.keyboard(' 2')
  cleanup()
  open('/')
  expect(await screen.findByRole('link', { name: /re-.*還剩 1 個/ })).toHaveAttribute('href', '/book/1/practice')
})

test('words asked again are part of the count of what is left', async () => {
  const words = ['refillable', 'reusable', 'returnable'].map((headword, index) => ({ ...word, id: index + 1, headword, status: 'learning', known: false, dueInDays: 7 }))
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-10', words }], lookalikes: [], oftenForgotten: words, forgottenLately: [] } }]
  open('/practice/forgotten')
  await userEvent.click(await screen.findByRole('button', { name: /^看英文，想意思/ }))
  await pastDoubleTap()
  await userEvent.keyboard(' ')
  await pastDoubleTap()
  await userEvent.keyboard('1')
  expect(await screen.findByText('還剩 3 個，含再問 1 個')).toBeInTheDocument()
})

test('the related terms of learned words can be practised from the word they come from', async () => {
  replies['DELETE /api/related-terms/refillability'] = [{ status: 204 }]
  const related = [{ relation: 'derivative', term: 'refillability', partOfSpeech: '名', meaning: '可補充的特性' }]
  replies['GET /api/sections/1'] = [
    { status: 200, body: { id: 1, part: 1, group: '表示「再」的字首', affix: 're-', variants: [], meaning: 'again', words: [{ ...word, related, origin: '能再裝滿一次，就是可補充的。', status: 'learning', known: false, dueInDays: 7 }] } },
  ]
  open('/book/1')
  await userEvent.click(await screen.findByRole('link', { name: '練衍生字和同義字 1 個' }))
  expect(await screen.findByRole('heading', { name: '要怎麼練習？' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '看例句，想單字' })).not.toBeInTheDocument()
  const starts = () => screen.getByRole('button', { name: /開始$/ })
  expect(starts()).toHaveTextContent('看中文和相關字，想單字')
  cleanup()
  localStorage.setItem('practice-clue', 'word')
  open('/book/1/related/practice')
  await screen.findByRole('heading', { name: '要怎麼練習？' })
  expect(starts()).toHaveTextContent('看英文，想意思')
  await userEvent.click(screen.getByRole('button', { name: /^看中文和相關字，想單字/ }))
  expect(screen.getByText('可補充的特性')).toBeInTheDocument()
  expect(screen.getByText('refillable')).toBeInTheDocument()
  expect(document.body).not.toHaveTextContent('refillability')
  await userEvent.keyboard(' ')
  expect(screen.getByRole('heading', { name: 'refillability' })).toHaveFocus()
  expect(screen.getByRole('list', { name: '構詞' })).toHaveTextContent('fill')
  expect(screen.getByText('能再裝滿一次，就是可補充的。')).toBeInTheDocument()
  await userEvent.keyboard('1')
  await screen.findByText('可補充的特性')
  expect(screen.getByText('再問 1 個')).toBeInTheDocument()
  await userEvent.keyboard(' 2')
  expect(await screen.findByRole('heading', { name: /一次就(記得|猜對)/ })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /明天複習/ })).not.toBeInTheDocument()
  await waitFor(() => expect(changesSent()).toEqual(['DELETE /api/related-terms/refillability']))
  cleanup()
  open('/')
  expect(await screen.findByRole('link', { name: /re- 的衍生字和同義字/ })).toHaveAttribute('href', '/book/1/related/practice')
})

test('words that are not in the book are guessed from the parts that are known', async () => {
  const parts = [{ form: 'un', meaning: 'not', kind: 'prefix', translation: '不' }, { form: 'wrap', meaning: 'wrap', kind: 'root', translation: '包起來' }]
  const asked = (id: number, headword: string, meaning: string) => ({ id, headword, partOfSpeech: '動', meaning, parts, origin: `${headword} 的說明`, text: `They ${headword} the box.`, translation: '他們對箱子做了一件事。', wrong: ['搬走', '畫畫', '修理'] })
  const words = [asked(1, 'unwrap', '拆開包裝，打開'), asked(2, 'unload', '卸貨'), asked(3, 'unlock', '打開鎖')]
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 0, reviewsInRound: 0, reviewedToday: 4 } }]
  replies['GET /api/beyond-words'] = [{ status: 200, body: { remembered: 0, waiting: 3, words } }]
  for (const { headword } of words) {
    replies[`PUT /api/beyond-words/${headword}/remembered`] = [{ status: 204 }]
    replies[`DELETE /api/beyond-words/${headword}/remembered`] = [{ status: 204 }]
  }
  open('/')
  await userEvent.click(await screen.findByRole('link', { name: /^猜 3 個/ }))
  const answers = ['拆開包裝', '卸貨', '打開鎖']
  const answerOf = () => answers[words.findIndex(({ headword }) => screen.getByRole('heading', { level: 1 }).textContent?.startsWith(headword))]
  await screen.findByRole('heading', { name: /書外\s*是什麼意思？/ })
  const missed = screen.getByRole('heading', { level: 1 }).textContent!.replace(/書外.*/, '')
  expect(screen.queryByRole('list', { name: '構詞' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '猜不出來，看拆開的部分' }))
  expect(screen.getByRole('list', { name: '構詞' })).toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: /搬走/ }))
  expect(screen.getByRole('status')).toHaveTextContent('沒猜對')
  expect(screen.getByText(`${missed} 的說明`)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '留下這一句' }).previousElementSibling).toHaveTextContent(`They ${missed} the box.`)
  replies['GET /api/beyond-words'] = [{ status: 200, body: { remembered: 9, waiting: 1, words: [] } }]
  for (let left = 3; left > 0; left -= 1) {
    await pastDoubleTap()
    await userEvent.click(screen.getByRole('button', { name: '下一個' }))
    await pastDoubleTap()
    if (left === 3) await userEvent.click(screen.getByRole('button', { name: '猜不出來，看拆開的部分' }))
    await userEvent.click(screen.getByRole('button', { name: new RegExp(answerOf()) }))
    expect(screen.getByRole('status')).toHaveTextContent('猜對了')
  }
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(await screen.findByRole('heading', { name: '3 個一次就猜對 2 個，其中 1 個先看了拆解' })).toBeInTheDocument()
  expect(screen.getByText('直接猜對').closest('li')).toHaveTextContent(/^1/)
  expect(screen.getByText('看拆解後猜對').closest('li')).toHaveTextContent(/^1/)
  expect(await screen.findByText('第一次就猜對的，累計 9 個')).toBeInTheDocument()
  await waitFor(() => expect(changesSent().toSorted()).toEqual([`DELETE /api/beyond-words/${missed}/remembered`, ...words.filter(({ headword }) => headword !== missed).map(({ headword }) => `PUT /api/beyond-words/${headword}/remembered`)].toSorted()))
  requests.length = 0
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '再練這 1 個' }))
  await pastDoubleTap()
  await userEvent.click(await screen.findByRole('button', { name: new RegExp(answerOf()) }))
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(await screen.findByText('剛看過答案，這次不算')).toBeInTheDocument()
  expect(screen.queryByText('直接猜對')).not.toBeInTheDocument()
  expect(changesSent()).toEqual([])
}, 20_000)

test('remembered related terms are saved and the others are asked again', async () => {
  const related = ['refillability', 'refiller'].map((term) => ({ relation: 'derivative', term, partOfSpeech: '名', meaning: `${term} 的意思` }))
  const body = { size: { headwords: 1704, derivatives: 876, synonyms: 601 }, remembered: 5, waiting: 2, terms: ['refillability', 'refiller'], words: [{ ...word, related, status: 'learning', known: false, dueInDays: 7 }] }
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 0, reviewsInRound: 0, reviewedToday: 4 } }]
  replies['GET /api/related-terms'] = [{ status: 200, body }]
  for (const term of body.terms) {
    replies[`PUT /api/related-terms/${term}`] = [{ status: 204 }]
    replies[`DELETE /api/related-terms/${term}`] = [{ status: 204 }]
  }
  open('/')
  await userEvent.click(await screen.findByRole('link', { name: /^練這 2 個/ }))
  await userEvent.click(await screen.findByRole('button', { name: /^看英文，想意思/ }))
  const asked = screen.getByRole('heading', { level: 1 }).textContent
  const other = body.terms.find((term) => term !== asked)
  await userEvent.keyboard(' 1')
  await screen.findByRole('heading', { name: other })
  await userEvent.keyboard(' 2')
  await screen.findByRole('heading', { name: asked! })
  await userEvent.click(screen.getByRole('button', { name: '復原上一次評分' }))
  await userEvent.keyboard('2')
  await screen.findByRole('heading', { name: asked! })
  await userEvent.keyboard(' 2')
  expect(await screen.findByRole('heading', { name: /一次就(記得|猜對)/ })).toBeInTheDocument()
  await waitFor(() =>
    expect(changesSent()).toEqual([
      `DELETE /api/related-terms/${asked}`,
      `PUT /api/related-terms/${other}`,
      `DELETE /api/related-terms/${other}`,
      `PUT /api/related-terms/${other}`,
    ]),
  )
  await waitFor(() => expect(answersCounted()).toBe(3))
})

test('a synonym can be picked out of four, and a wrong pick is asked again', async () => {
  const related = [{ relation: 'synonym', term: 'top up', partOfSpeech: '', meaning: '加滿' }]
  const choices = { 'top up': [{ term: 'cut down', meaning: '減少' }, { term: 'give in', meaning: '讓步' }, { term: 'look out', meaning: '小心' }] }
  replies['GET /api/related-terms'] = [
    { status: 200, body: { ...noRelatedTerms, waiting: 1, terms: ['top up'], words: [{ ...word, related, status: 'learning', known: false, dueInDays: 7 }], choices } },
  ]
  replies['DELETE /api/related-terms/top%20up'] = [{ status: 204 }]
  open('/practice/related')
  await userEvent.click(await screen.findByRole('button', { name: /選意思/ }))
  expect(screen.getByRole('heading', { name: '和 refillable 意思最接近的是哪一個？' })).toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'look out' }))
  await userEvent.click(screen.getByRole('button', { name: /復原/ }))
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'give in' }))
  expect(screen.getByRole('status')).toHaveTextContent('答錯了')
  expect(screen.getByLabelText('正確答案').parentElement).toHaveTextContent('top up')
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  await pastDoubleTap()
  await userEvent.click(await screen.findByRole('button', { name: 'top up' }))
  expect(screen.getByRole('status')).toHaveTextContent('答對了')
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(await screen.findByRole('heading', { name: /一次就(記得|猜對)/ })).toBeInTheDocument()
  await waitFor(() => expect(changesSent()).toEqual(['DELETE /api/related-terms/top%20up']))
})

test('a sentence never read before is completed with one of four words', async () => {
  const forgotten = [['refillable', '可重新裝填的'], ['lamp', '燈'], ['river', '河流'], ['chair', '椅子']].map(([headword, meaning], index) => ({
    ...word,
    id: 7 + index,
    headword,
    senses: [{ partOfSpeech: '名', meaning }],
    newSentence: { text: `I like this ${headword}.`, translation: `我喜歡這個${meaning}。`, focus: [headword] },
    status: 'learning',
    known: false,
    dueInDays: 7,
    times: 2,
  }))
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [], lookalikes: [], oftenForgotten: forgotten } }]
  open('/practice/forgotten')
  expect(await screen.findByRole('button', { name: /^看英文，想意思/ })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /填進沒讀過的句子/ })).not.toBeInTheDocument()
  await pickClue(/^填進沒讀過的句子/)
  expect(screen.getByRole('heading', { name: '空格裡是哪一個單字？' })).toBeInTheDocument()
  expect(screen.getByRole('img', { name: '空格' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '看句子的中文' }))
  const translation = screen.getByText(/我喜歡這個/).textContent
  const answer = forgotten.find(({ newSentence }) => newSentence.translation === translation)!
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: answer.headword }))
  expect(screen.getByRole('status')).toHaveTextContent('答對了')
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(screen.queryByText(/我喜歡這個/)).not.toBeInTheDocument()
  expect(screen.getByText('還剩 3 個')).toBeInTheDocument()
})

const listedAffixes = [['re-', '再'], ['lum', '光'], ['port', '帶'], ['sub-', '下面'], ['tele-', '遠']].map(([affix, translation], index) => ({
  affix,
  translation,
  variants: [],
  meaning: `idea${'abcde'[index]}`,
  sectionId: index + 1,
  learned: index < 2,
  timesForgotten: index,
  isWaiting: index < 2,
  sample: { headword: `sample${index}`, parts: [], senses: [{ partOfSpeech: '名', meaning: `例字${index}` }] },
}))

test('learned prefixes and roots are practised from the table until they are remembered', async () => {
  const listed = listedAffixes
  replies['GET /api/affixes'] = [{ status: 200, body: { affixes: listed } }]
  replies['PUT /api/affixes/re-/remembered'] = [{ status: 204 }]
  replies['DELETE /api/affixes/lum/remembered'] = [{ status: 204 }]
  open('/affixes')
  await userEvent.click(await screen.findByRole('link', { name: '練習 2 個' }))
  expect(screen.queryByRole('button', { name: /想單字/ })).not.toBeInTheDocument()
  await userEvent.click(await screen.findByRole('button', { name: /選意思/ }))
  const asked = () => listed.find(({ affix }) => screen.getByRole('heading', { level: 1 }).textContent?.startsWith(affix))!
  for (let turn = 0; turn < 3; turn++) {
    const { affix, translation, sample } = asked()
    const isMissed = affix === 'lum' && !changesSent().includes('DELETE /api/affixes/lum/remembered')
    await pastDoubleTap()
    await userEvent.click(screen.getAllByRole('button', { name: isMissed ? /^(帶|下面|遠)$/ : translation })[0])
    expect(screen.getByText(sample.headword)).toBeInTheDocument()
    await pastDoubleTap()
    await userEvent.click(screen.getByRole('button', { name: '下一個' }))
    if (isMissed) await waitFor(() => expect(changesSent()).toContain('DELETE /api/affixes/lum/remembered'))
  }
  expect(await screen.findByRole('heading', { name: /一次就(記得|猜對)/ })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '回到一覽表' })).toHaveAttribute('href', '/affixes')
  await waitFor(() => expect(changesSent().toSorted()).toEqual(['DELETE /api/affixes/lum/remembered', 'PUT /api/affixes/re-/remembered']))
})

async function openAffixPractice() {
  replies['GET /api/affixes'] = [{ status: 200, body: { affixes: listedAffixes } }]
  for (const method of ['PUT', 'DELETE']) for (const { affix } of listedAffixes) replies[`${method} /api/affixes/${affix}/remembered`] = [{ status: 204 }]
  open('/practice/affixes')
  await userEvent.click(await screen.findByRole('button', { name: /選意思/ }))
}

test('an affix picked by mistake and undone keeps when it is asked next, until the answer stands', async () => {
  await openAffixPractice()
  await userEvent.keyboard('1')
  await screen.findByRole('status')
  await userEvent.click(screen.getByRole('button', { name: '復原上一次評分' }))
  await userEvent.keyboard('2')
  await screen.findByRole('status')
  expect(changesSent()).toEqual([])
  cleanup()
  await waitFor(() => expect(changesSent()).toEqual([expect.stringMatching(/^(PUT|DELETE) \/api\/affixes\/.+\/remembered$/)]))
})

function hidePage() {
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  visibility.mockRestore()
}

async function pickAffix(isRight: boolean) {
  const asked = listedAffixes.find(({ affix }) => screen.getByRole('heading', { level: 1 }).textContent?.startsWith(affix))!
  const options = screen.getAllByRole('button').filter(({ textContent }) => /^[1-4]?(再|光|帶|下面|遠)$/.test(textContent ?? ''))
  await pastDoubleTap()
  await userEvent.click(options.find(({ textContent }) => textContent!.endsWith(asked.translation) === isRight)!)
  await screen.findByRole('status')
  return `/api/affixes/${asked.affix}/remembered`
}

test.each([
  ['the app goes to the background', hidePage],
  ['the page is closed', () => act(() => void window.dispatchEvent(new Event('pagehide')))],
])('a wrong answer is kept as forgotten once when %s before the next question', async (_, leave) => {
  await openAffixPractice()
  const path = await pickAffix(false)
  expect(changesSent()).toEqual([])
  leave()
  await waitFor(() => expect(changesSent()).toEqual([`DELETE ${path}`]))
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  cleanup()
  expect(changesSent()).toEqual([`DELETE ${path}`])
})

test('taking back an answer kept in the background leaves the word waiting, not remembered', async () => {
  await openAffixPractice()
  const path = await pickAffix(true)
  hidePage()
  await waitFor(() => expect(changesSent()).toEqual([`PUT ${path}`]))
  await userEvent.click(screen.getByRole('button', { name: '復原上一次評分' }))
  await waitFor(() => expect(changesSent()).toEqual([`PUT ${path}`, `DELETE ${path}`]))
  await pickAffix(false)
  hidePage()
  await userEvent.click(screen.getByRole('button', { name: '復原上一次評分' }))
  cleanup()
  await waitFor(() => expect(changesSent()).toEqual([`PUT ${path}`, `DELETE ${path}`, `DELETE ${path}`, `DELETE ${path}`]))
  const sent = requests.filter(({ key }) => key.endsWith(path)).map(({ headers }) => [headers.get('Answer-Id'), headers.get('Undo-Answer')])
  const [[remembered], , [forgotten]] = sent
  expect([remembered, forgotten]).toEqual([expect.any(String), expect.any(String)])
  expect(remembered).not.toBe(forgotten)
  expect(sent).toEqual([[remembered, null], [null, remembered], [forgotten, null], [null, forgotten]])
})

test('an affix that does not fit is still explained by its example word beside the next button', async () => {
  const parts = [{ form: 're', meaning: 'again', kind: 'prefix', translation: '再' }, { form: 'wrap', meaning: 'wrap', kind: 'root', translation: '包' }]
  const listed = listedAffixes.map((affix) => ({ ...affix, sample: { ...affix.sample, headword: 'rewrap', parts } }))
  replies['GET /api/affixes'] = [{ status: 200, body: { affixes: listed } }]
  open('/practice/affixes')
  await userEvent.click(await screen.findByRole('button', { name: /選意思/ }))
  const places = vi.spyOn(Element.prototype, 'getBoundingClientRect')
  onTestFinished(() => places.mockRestore())
  places.mockImplementation(function (this: Element) {
    return new DOMRect(0, this.matches('[data-key-piece]') ? 460 : 500, 300, 200)
  })
  await userEvent.keyboard('1')
  expect(await screen.findByRole('button', { name: /^答(對|錯)了\s*rewrap：re 再 ＋ wrap 包$/ })).toBeInTheDocument()
})

test('tapping twice neither answers the next question nor skips the explanation', async () => {
  const forgotten = [['refillable', '可重新裝填的'], ['lamp', '燈'], ['river', '河流'], ['chair', '椅子']].map(([headword, meaning], index) => ({
    ...word,
    id: 7 + index,
    headword,
    senses: [{ partOfSpeech: '名', meaning }],
    status: 'learning',
    known: false,
    dueInDays: 7,
    times: 2,
  }))
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [], lookalikes: [], oftenForgotten: forgotten } }]
  open('/practice/forgotten')
  await pickClue(/^選意思/)
  await userEvent.click(screen.getByRole('button', { name: '燈' }))
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '燈' }))
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(screen.getByRole('status')).toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})

test('often forgotten words can be picked out of four meanings', async () => {
  const forgotten = [['refillable', '可重新裝填的'], ['lamp', '燈'], ['river', '河流'], ['chair', '椅子']].map(([headword, meaning], index) => ({
    ...word,
    id: 7 + index,
    headword,
    senses: [{ partOfSpeech: '名', meaning }],
    status: 'learning',
    known: false,
    dueInDays: 7,
    times: 2,
  }))
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [], lookalikes: [], oftenForgotten: forgotten } }]
  open('/practice/forgotten')
  await pickClue(/^選意思/)
  const asked = screen.getByRole('heading', { level: 1 }).textContent
  const answer = forgotten.find(({ headword }) => asked?.startsWith(headword))!
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: answer.senses[0].meaning }))
  expect(screen.getByRole('status')).toHaveTextContent('答對了')
  expect(screen.getByRole('list', { name: '構詞' })).toBeInTheDocument()
})

test('the word whose meaning is asked can be heard before and after answering, but not a blank', async () => {
  const words = [['refillable', '可重新裝填的'], ['lamp', '燈'], ['river', '河流'], ['chair', '椅子']].map(([headword, meaning], index) => ({
    ...word,
    id: 7 + index,
    headword,
    senses: [{ partOfSpeech: '名', meaning }],
    audio: { start: 0, end: 1 },
    newSentence: { text: `Look at the ${headword}.`, translation: '看那個東西。', focus: [headword] },
    status: 'learning',
    known: false,
    dueInDays: 7,
  }))
  replies['GET /api/audio/1'] = [{ status: 404 }]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [], lookalikes: [], oftenForgotten: words } }]
  open('/practice/forgotten')
  await pickClue(/^選意思/)
  expect(screen.getByRole('button', { name: '播放發音' })).toBeInTheDocument()
  await userEvent.keyboard('1')
  expect(await screen.findByRole('status')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '播放發音' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '復原上一次評分' }))
  cleanup()
  open('/practice/forgotten')
  await pickClue(/^填進沒讀過的句子/)
  expect(screen.getByRole('heading', { name: '空格裡是哪一個單字？' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '播放發音' })).not.toBeInTheDocument()
})

const fourWords = [['refillable', '可重新裝填的'], ['lamp', '燈'], ['river', '河流'], ['chair', '椅子']].map(([headword, meaning], index) => ({
  ...word,
  id: 7 + index,
  headword,
  senses: [{ partOfSpeech: '名', meaning }],
  status: 'learning',
  known: false,
  dueInDays: 7,
}))

async function openMeaningPractice() {
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [], lookalikes: [], oftenForgotten: fourWords } }]
  open('/practice/forgotten')
  await pickClue(/^選意思/)
}

async function pickMeaning(isRight: boolean) {
  const { headword } = askedWord()
  const [{ senses: [{ meaning }] }] = fourWords.filter((candidate) => (candidate.headword === headword) === isRight)
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: meaning }))
  expect(await screen.findByRole('status')).toHaveTextContent(isRight ? '答對了' : '答錯了')
}

function askedWord() {
  const heading = screen.getByRole('heading', { level: 1 }).textContent
  return fourWords.find(({ headword }) => heading.includes(headword))!
}

const answersSent = () => requests.filter(({ key }) => key.includes('/api/practice-answers/')).map(({ key }) => key.split(' ')[0])
const answeredShown = () => screen.getByRole<HTMLProgressElement>('progressbar', { name: '練習進度' }).value

test('the progress moves with a right answer, not with a wrong one, and goes back when it is undone', async () => {
  await openMeaningPractice()
  const first = askedWord()
  await pickMeaning(true)
  expect(answeredShown()).toBe(1)
  expect(screen.getByText('還剩 3 個')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '復原上一次評分' }))
  expect(answeredShown()).toBe(0)
  expect(askedWord()).toBe(first)
  await waitFor(() => expect(answersSent()).toEqual(['PUT', 'DELETE']))
  await pickMeaning(false)
  expect(answeredShown()).toBe(0)
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(answeredShown()).toBe(0)
  await pickMeaning(true)
  expect(answeredShown()).toBe(1)
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(answeredShown()).toBe(1)
  expect(screen.getByText('還剩 3 個，含再問 1 個')).toBeInTheDocument()
})

test('an answer counts even when leaving before the next question', async () => {
  await openMeaningPractice()
  const first = askedWord()
  await pickMeaning(true)
  cleanup()
  open('/practice/forgotten')
  await screen.findByRole('progressbar', { name: '練習進度' })
  expect(answeredShown()).toBe(1)
  expect(askedWord()).not.toBe(first)
})

test('taking back the last answer of a round makes the practice unfinished again, but not after repeating it', async () => {
  const undo = () => userEvent.click(screen.getByRole('button', { name: '復原上一次評分' }))
  const answerPreposition = async (name: string) => {
    await pastDoubleTap()
    await userEvent.click(screen.getByRole('button', { name }))
  }
  const next = async () => {
    await pastDoubleTap()
    await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  }
  await openPrepositionPractice()
  await answerPreposition('at')
  expect(practicesDone()).toEqual(['2026-03-09'])
  await undo()
  expect(practicesDone()).toEqual([])
  await answerPreposition('at')
  await next()
  expect(practicesDone()).toEqual(['2026-03-09'])
  await undo()
  expect(practicesDone()).toEqual([])
  await answerPreposition('among')
  await next()
  await answerPreposition('at')
  await next()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '再練這 1 個' }))
  await answerPreposition('at')
  await undo()
  expect(practicesDone()).toEqual(['2026-03-09'])
})

test('the other options make room only when the reason does not fit above them', async () => {
  await openMeaningPractice()
  let reasonBottom = 300
  const places = vi.spyOn(Element.prototype, 'getBoundingClientRect')
  onTestFinished(() => places.mockRestore())
  places.mockImplementation(function (this: Element) {
    if (this.matches('[data-key-piece]')) return new DOMRect(0, reasonBottom - 100, 300, 100)
    return new DOMRect(0, 400, 300, 40)
  })
  const makesRoom = () => document.querySelector('[data-tight="true"]') !== null
  await pickMeaning(true)
  expect(makesRoom()).toBe(false)
  await userEvent.click(screen.getByRole('button', { name: '復原上一次評分' }))
  reasonBottom = 450
  await pickMeaning(true)
  expect(makesRoom()).toBe(true)
})

test('practice continues where it stopped', async () => {
  const other = { ...word, id: 8, headword: 'reusable' }
  replies['GET /api/learned'] = [
    {
      status: 200,
      body: { today: '2026-03-10', days: [{ date: '2026-03-09', words: [word, other].map((item) => ({ ...item, status: 'learning', known: false, dueInDays: 7 })) }], lookalikes: [], oftenForgotten: [] },
    },
  ]
  open('/practice/2026-03-09')
  await userEvent.click(await screen.findByRole('button', { name: /^看英文，想意思/ }))
  await userEvent.keyboard(' 2')
  expect(screen.getByText('還剩 1 個')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '復原上一次評分' }))
  expect(screen.getByText('還剩 2 個')).toBeInTheDocument()
  await userEvent.keyboard('2')
  expect(screen.getByText('還剩 1 個')).toBeInTheDocument()
  const remaining = screen.getByRole('heading', { level: 1 }).textContent
  cleanup()
  open('/practice/2026-03-09')
  expect(await screen.findByRole('heading', { name: remaining! })).toBeInTheDocument()
  expect(screen.getByText('還剩 1 個')).toBeInTheDocument()
})

test('listening practice hides the word until the answer is shown', async () => {
  const heard = { ...word, audio: { start: 0, end: 1 }, status: 'learning', known: false, dueInDays: 7 }
  replies['GET /api/learned'] = [
    { status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words: [heard] }], lookalikes: [], oftenForgotten: [] } },
  ]
  replies['GET /api/audio/1'] = [{ status: 404 }]
  open('/practice/2026-03-09')
  await pickClue(/^聽發音，想單字/)
  expect(screen.getByRole('button', { name: '再聽一次' })).toBeInTheDocument()
  expect(document.body).not.toHaveTextContent('refillable')
  await userEvent.keyboard(' ')
  expect(screen.getByRole('heading', { name: 'refillable' })).toBeInTheDocument()
})

test('a word is picked out of a sentence that is only heard', async () => {
  const audio = { start: 0, end: 1 }
  const words = ['lamp', 'lamb', 'damp', 'camp'].map((headword, index) => ({
    ...word,
    id: index + 1,
    headword,
    pronunciations: [headword],
    examples: index === 0 ? [{ text: 'She left the lamp on.', translation: '她沒關燈。', focus: ['lamp'], audio }] : [],
    status: 'learning',
    known: false,
    dueInDays: 7,
  }))
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words }], lookalikes: [], oftenForgotten: [] } }]
  replies['GET /api/audio/1'] = [{ status: 404 }]
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words, readings: [] } }]
  open('/practice/2026-03-09')
  await pickClue(/^聽句子，選出聽到的單字/)
  expect(await screen.findByRole('heading', { name: '句子裡有哪一個單字？' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '再聽一次' })).toBeInTheDocument()
  expect(document.body).not.toHaveTextContent('She left')
  await userEvent.click(screen.getByRole('button', { name: '聽不清楚，看句子' }))
  expect(document.body).toHaveTextContent(/She left the\s+on\./)
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'lamp' }))
  expect(screen.getByRole('status')).toHaveTextContent('答對了')
  expect(document.body).toHaveTextContent('She left the lamp on.')
  expect(screen.getByText('她沒關燈。')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '再聽一次' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '聽不清楚，看句子' })).not.toBeInTheDocument()
})

test('a sentence heard wrong is asked again the next day', async () => {
  localStorage.setItem('missed-uses', JSON.stringify([{ wordId: 7, clue: 'heard-sentence', on: '2026-03-01' }]))
  const heard = { ...word, examples: [{ text: 'It is refillable.', translation: '可以補充。', focus: ['refillable'], audio: { start: 0, end: 1 } }], status: 'learning', known: false, dueInDays: 7 }
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: [heard, { ...heard, id: 8, headword: 'lamp', examples: [] }], readings: [] } }]
  replies['GET /api/audio/1'] = [{ status: 404 }]
  open('/practice/missed-uses')
  expect(await screen.findByRole('heading', { name: '句子裡有哪一個單字？' })).toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'refillable' }))
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(JSON.parse(localStorage.getItem('missed-uses')!)).toEqual([])
})

test('words that are often forgotten can be practised once the day is done', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 0, reviewsInRound: 0, reviewedToday: 4, forgottenCount: 6 } }]
  replies['GET /api/related-terms'] = [{ status: 200, body: { size: { headwords: 1704, derivatives: 876, synonyms: 601 }, remembered: 0, waiting: 1, terms: ['refillability'], words: [{ ...word, related: [{ kind: 'derivative', term: 'refillability', partOfSpeech: '名', meaning: '可補充性' }], status: 'learning', known: false, dueInDays: 7 }] } }]
  open('/')
  expect(await screen.findByRole('link', { name: /^練常忘的 6 個/ })).toHaveAttribute('href', '/practice/forgotten')
  await userEvent.click(screen.getByRole('button', { name: '推薦別的' }))
  expect(screen.queryByRole('link', { name: /^練常忘的 6 個/ })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: /^練這 1 個/ }))
})

test('a word can be recalled from the meanings of its parts', async () => {
  const learned = { ...word, status: 'learning', known: false, dueInDays: 7, parts: [{ form: 're', meaning: 'again', translation: '再', kind: 'prefix' }] }
  replies['GET /api/learned'] = [
    { status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words: [learned] }], oftenForgotten: [] } },
  ]
  open('/practice/2026-03-09')
  await userEvent.click(await screen.findByRole('button', { name: /^看中文和構詞，想單字/ }))
  expect(screen.getByRole('list', { name: '構詞的意思' })).toHaveTextContent('again再')
  expect(document.body).not.toHaveTextContent('refillable')
  await userEvent.keyboard(' ')
  expect(screen.getByRole('heading', { name: 'refillable' })).toBeInTheDocument()
})

test('a word can be recalled from a sentence that is not in the book', async () => {
  const newSentence = { text: 'My bottle is refillable.', translation: '我的瓶子可以再裝。', focus: ['refillable'] }
  const learned = { ...word, status: 'learning', known: false, dueInDays: 7, newSentence }
  replies['GET /api/learned'] = [
    { status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words: [learned] }], oftenForgotten: [] } },
  ]
  open('/practice/2026-03-09')
  await pickClue(/^看沒讀過的句子，想單字/)
  expect(screen.getByText('我的瓶子可以再裝。')).toBeInTheDocument()
  expect(document.body).not.toHaveTextContent('refillable')
  await userEvent.keyboard(' ')
  expect(document.body).toHaveTextContent('My bottle is refillable.')
})

test('the preposition after a word is picked out of four', async () => {
  await openPrepositionPractice()
  expect(screen.getByRole('heading', { name: '空格裡是哪一個介系詞？' })).toHaveFocus()
  expect(screen.getByText('還剩 1 個')).toBeInTheDocument()
  expect(document.body).not.toHaveTextContent('refillable at')
  expect(document.body).not.toHaveTextContent(wordPattern.meaning)
  expect(document.body).not.toHaveTextContent(wordPattern.translation)
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'among' }))
  expect(screen.getByRole('status')).toHaveTextContent('答錯了')
  expect(screen.getByLabelText('正確答案').parentElement).toHaveTextContent('at')
  expect(screen.getByText('refillable at')).toBeInTheDocument()
  expect(screen.getByText(wordPattern.meaning)).toBeInTheDocument()
  expect(screen.getByText(wordPattern.translation)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /復原/ }))
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  await userEvent.keyboard(String(screen.getAllByRole('listitem').findIndex(({ textContent }) => textContent?.endsWith('over')) + 1))
  expect(screen.getByRole('status')).toHaveTextContent('答錯了')
  await userEvent.keyboard(' ')
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'at' }))
  expect(screen.getByRole('status')).toHaveTextContent('答對了')
  expect(screen.getByText(wordPattern.again.translation)).toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(await screen.findByRole('heading', { name: /一次就(記得|猜對)/ })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '1 個一次就記得 0 個' })).toBeInTheDocument()
})

test('a double tap neither answers nor skips a preposition question', async () => {
  await openPrepositionPractice()
  await userEvent.click(screen.getByRole('button', { name: 'at' }))
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'at' }))
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(screen.getByRole('status')).toHaveTextContent('答對了')
})

test('the right form of a word is picked out of four', async () => {
  const wordForm = {
    text: 'They refilled the jug quickly.',
    translation: '他們很快就把水壺裝滿。',
    focus: ['quickly'],
    forms: [['quickly', '副', '很快地'], ['quick', '形', '快的'], ['quickness', '名', '敏捷'], ['quicken', '動', '加快']].map(([term, partOfSpeech, meaning]) => ({ term, partOfSpeech, meaning })),
    reason: '修飾動詞的是副詞。',
    again: { text: 'He gave a quick answer.', translation: '他很快回答。', focus: ['quick'], reason: '名詞前面放形容詞。' },
  }
  const learned = { ...word, status: 'learning', known: false, dueInDays: 7 }
  const words = [{ ...learned, wordForm }, { ...learned, id: 8, headword: 'lamp' }]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words }], oftenForgotten: [] } }]
  open('/practice/2026-03-09')
  await pickClue(/^選詞性/)
  expect(screen.getByRole('heading', { name: '空格裡要填哪一種變化？' })).toHaveFocus()
  expect(screen.getByText('還剩 1 個')).toBeInTheDocument()
  expect(document.body).not.toHaveTextContent('副詞')
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'quickness' }))
  expect(screen.getByRole('status')).toHaveTextContent('答錯了')
  expect(screen.getByText(wordForm.reason)).toBeInTheDocument()
  expect(within(screen.getByRole('list', { name: '每個選項' })).getAllByRole('listitem')).toHaveLength(wordForm.forms.length)
  expect(document.body).toHaveTextContent('形容詞')
  expect(screen.getByText(wordForm.translation)).toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(document.body).toHaveTextContent('He gave a(n)')
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'quick' }))
  expect(screen.getByRole('status')).toHaveTextContent('答對了')
  expect(screen.getByText(wordForm.again.reason)).toBeInTheDocument()
})

test('a tile only starts practice and shows how many are in the round', async () => {
  const learned = { ...word, status: 'learning', known: false, dueInDays: 7 }
  const related = [{ relation: 'derivative', term: 'refillability', partOfSpeech: '名', meaning: '可補充性' }]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words: [learned] }], lookalikes: [], oftenForgotten: [], forgottenLately: [], sectionsLately: [], recall: { reviewed: 0, remembered: 0 }, recallBefore: { reviewed: 0, remembered: 0 }, firmCount: 0, upcoming: [] } }]
  replies['GET /api/related-terms'] = [{ status: 200, body: { ...noRelatedTerms, waiting: 811, terms: ['refillability'], words: [{ ...learned, related }] } }]
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, forgottenCount: 1 } }]
  open('/learned')
  const tile = await screen.findByRole('link', { name: '衍生、同義字，練習 811 個裡的 1 個' })
  expect(within(tile).getByText('1')).toBeInTheDocument()
  expect(within(tile.closest('li')!).queryByRole('button')).not.toBeInTheDocument()
  await showLists('換個考法')
  const list = screen.getByRole('button', { name: '衍生、同義字，1 個' })
  if (list.getAttribute('aria-expanded') === 'false') await userEvent.click(list)
  expect(screen.getByText('可補充性')).toBeInTheDocument()
})

test('the questions of all learned words can be practised from one place', async () => {
  const wordForm = { text: 'They refilled it quickly.', translation: '很快。', focus: ['quickly'], reason: '理由。', forms: ['quickly', 'quick', 'quickness', 'quicken'].map((term) => ({ term, partOfSpeech: '副', meaning: '快' })) }
  const learned = { ...word, status: 'learning', known: false, dueInDays: 7 }
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words: [learned] }], lookalikes: [], oftenForgotten: [], forgottenLately: [], sectionsLately: [], recall: { reviewed: 0, remembered: 0 }, recallBefore: { reviewed: 0, remembered: 0 }, firmCount: 0, upcoming: [], wordForms: [{ ...learned, wordForm }], patterns: [{ ...learned, pattern: wordPattern }] } }]
  open('/learned')
  expect(await screen.findByRole('link', { name: '選詞性，練習這 1 個' })).toHaveAttribute('href', '/practice/word-forms')
  expect(screen.getByRole('link', { name: '選介系詞，練習這 1 個' })).toHaveAttribute('href', '/practice/patterns')
  expect(screen.getByRole('link', { name: '練習這 1 個' })).toHaveAttribute('href', '/practice/2026-03-09')
  await showLists('換個考法')
  await userEvent.click(screen.getByRole('button', { name: '選介系詞，1 個' }))
  await userEvent.click(screen.getByRole('button', { name: '選詞性，1 個' }))
  expect(screen.getByRole('button', { name: '選介系詞，1 個' })).toHaveAttribute('aria-expanded', 'false')
  cleanup()
  open('/practice/word-forms')
  expect(await screen.findByRole('heading', { name: '空格裡要填哪一種變化？' })).toBeInTheDocument()
  cleanup()
  open('/practice/patterns')
  expect(await screen.findByRole('heading', { name: '空格裡是哪一個介系詞？' })).toBeInTheDocument()
})

test('each group switches between practising and its lists, so a tile never does two things', async () => {
  const learned = { ...word, status: 'learning', known: false, dueInDays: 7 }
  replies['GET /api/learned'] = [{ status: 200, body: { ...learnedLately, oftenForgotten: [{ ...learned, times: 2 }], wordForms: [learned], patterns: [learned], firmWords: [learned] } }]
  open('/learned')
  const repair = within((await screen.findByRole('heading', { name: '再練一次' })).closest('section')!)
  const change = within(screen.getByRole('heading', { name: '換個考法' }).closest('section')!)
  expect(change.getByRole('link', { name: '選介系詞，練習這 1 個' })).toHaveTextContent(/sit.*on \/ in/)
  expect(change.getAllByRole('button').map(({ textContent }) => textContent)).toEqual(['練習', '清單'])
  const lists = change.getByRole('button', { name: '清單，換個考法', pressed: false })
  await userEvent.click(lists)
  expect(lists).toHaveAttribute('aria-pressed', 'true')
  expect(change.queryByRole('link')).not.toBeInTheDocument()
  expect(change.getAllByRole('button', { expanded: false }).map(({ textContent }) => textContent)).toEqual([expect.stringContaining('選詞性'), expect.stringContaining('選介系詞')])
  expect(repair.getByRole('link', { name: '常忘記的，練習這 1 個' })).toBeInTheDocument()
  await userEvent.click(lists)
  expect(lists).toHaveAttribute('aria-pressed', 'true')
  await userEvent.click(change.getByRole('button', { name: '練習，換個考法', pressed: false }))
  expect(change.getByRole('link', { name: '看中文想英文，練習這 1 個' })).toBeInTheDocument()
  expect(change.queryByRole('button', { expanded: false })).not.toBeInTheDocument()
})

test('own words that are all remembered still show their list', async () => {
  replies['GET /api/saved-words'] = [{ status: 200, body: { words: [{ id: 1, term: 'lamp shade', meaning: '燈罩', sentence: '', isWaiting: false }] } }]
  replies['GET /api/learned'] = [{ status: 200, body: learnedLately }]
  open('/learned')
  expect(await screen.findByRole('button', { name: '自己收的單字，1 個' })).toHaveAttribute('aria-expanded', 'true')
  expect(screen.getByText('lamp shade')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '清單，再練一次' })).not.toBeInTheDocument()
})

test('words without a pattern come back when the kind of practice changes', async () => {
  await openPrepositionPractice()
  await userEvent.click(screen.getByRole('button', { name: '換練法' }))
  await userEvent.click(screen.getByRole('button', { name: /^看英文，想意思/ }))
  expect(screen.getByText('還剩 3 個')).toBeInTheDocument()
})

test('the preposition practice is not offered without patterns', async () => {
  const learned = { ...word, status: 'learning', known: false, dueInDays: 7 }
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words: [learned] }], oftenForgotten: [] } }]
  open('/practice/2026-03-09')
  await screen.findByRole('button', { name: /^看英文，想意思/ })
  expect(screen.queryByRole('button', { name: /選介系詞/ })).not.toBeInTheDocument()
})

test('the usual pattern and usage note of a word show only after its answer', async () => {
  replies['GET /api/queue'][0].body = { items: [{ mode: 'review', word: { ...word, pattern: wordPattern, usageNote: '多半說筆或瓶子。' }, section, next: { recalled: 3, easy: 9 } }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  expect(screen.queryByText('常用搭配')).not.toBeInTheDocument()
  expect(screen.queryByText('用的時候')).not.toBeInTheDocument()
  await userEvent.keyboard(' ')
  expect(screen.getByText('常用搭配').parentElement).toHaveTextContent('常用搭配refillable at可以在……補充')
  expect(screen.getByText('用的時候').parentElement).toHaveTextContent('用的時候多半說筆或瓶子。')
})

test('a missed near synonym comes back in another sentence', async () => {
  await openNearSynonymPractice()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'reusable' }))
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'refillable' }))
  expect(screen.getByText(nearSynonym.again.translation)).toBeInTheDocument()
  await userEvent.keyboard(' ')
  expect(await screen.findByRole('heading', { name: /一次就(記得|猜對)/ })).toBeInTheDocument()
  expect(screen.getByText(nearSynonym.difference).parentElement).toHaveTextContent(nearSynonym.text)
})

test('the right one of two near synonyms is picked for a sentence', async () => {
  expect(await openNearSynonymPractice()).toHaveFocus()
  expect(screen.queryByRole('button', { name: '換練法' })).not.toBeInTheDocument()
  expect(document.body).not.toHaveTextContent(nearSynonym.difference)
  expect(document.body).not.toHaveTextContent(nearSynonym.translation)
  await userEvent.click(screen.getByRole('button', { name: 'reusable' }))
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  await userEvent.keyboard(String(screen.getAllByRole('listitem').findIndex(({ textContent }) => textContent?.endsWith('reusable')) + 1))
  expect(screen.getByRole('status')).toHaveTextContent('答錯了')
  expect(screen.getByLabelText('正確答案').parentElement).toHaveTextContent(`refillable${nearSynonym.difference}`)
  expect(screen.getByLabelText('你選的').parentElement).toHaveTextContent(`reusable${nearSynonym.others[0].difference}`)
  expect(screen.getByText(nearSynonym.translation)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /復原/ }))
  expect(document.body).not.toHaveTextContent(nearSynonym.difference)
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'refillable' }))
  expect(screen.getByRole('status')).toHaveTextContent('答對了')
  await userEvent.keyboard(' ')
  expect(await screen.findByRole('heading', { name: /一次就(記得|猜對)/ })).toBeInTheDocument()
})

test('a started practice of near synonyms is offered again today and goes on where it stopped', async () => {
  await openNearSynonymPractice()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'reusable' }))
  await userEvent.keyboard(' ')
  cleanup()
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 0, reviewsInRound: 0, reviewedToday: 1 } }]
  open('/')
  expect(await screen.findByRole('link', { name: /意思相近的.*還剩 1 個/ })).toHaveAttribute('href', '/practice/near-synonyms')
  cleanup()
  open('/practice/near-synonyms')
  expect(await screen.findByRole('heading', { name: '意思相近，哪一個才對？' })).toBeInTheDocument()
})

test('near synonyms are left out when an older copy does not have them', async () => {
  const learned = { ...word, status: 'learning', known: false, dueInDays: 7 }
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words: [learned] }], oftenForgotten: [], lookalikes: [], recall: { reviewed: 0, remembered: 0 }, recallBefore: { reviewed: 0, remembered: 0 }, firmCount: 0, upcoming: [] } }]
  open('/learned')
  expect(await screen.findByRole('button', { name: '昨天，1 個' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /意思相近的/ })).not.toBeInTheDocument()
  cleanup()
  open('/practice/near-synonyms')
  expect(await screen.findByRole('heading', { name: '沒有可以練習的單字' })).toBeInTheDocument()
})

test('how near synonyms differ shows only after the answer', async () => {
  replies['GET /api/queue'][0].body = { items: [{ mode: 'review', word: { ...word, nearSynonym }, section, next: { recalled: 3, easy: 9 } }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  expect(screen.queryByText('意思相近，怎麼分')).not.toBeInTheDocument()
  expect(document.body).not.toHaveTextContent('reusable')
  await userEvent.keyboard(' ')
  const members = within(screen.getByRole('heading', { name: '意思相近，怎麼分' }).parentElement!).getAllByRole('listitem')
  expect(members.map(({ textContent }) => textContent)).toEqual([`refillable${nearSynonym.difference}`, `reusable可重複使用的${nearSynonym.others[0].difference}`])
})

test('how to tell a word from others spelled alike shows only after the answer', async () => {
  const mixUps = [{ tip: '看字尾', others: [{ headword: 'refit', meaning: '整修' }] }]
  replies['GET /api/queue'][0].body = { items: [{ mode: 'review', word: { ...word, mixUps }, section, next: { recalled: 3, easy: 9 } }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  expect(document.body).not.toHaveTextContent('看字尾')
  await userEvent.keyboard(' ')
  expect(screen.getByRole('heading', { name: '拼法很像，怎麼分' }).parentElement).toHaveTextContent('refit整修看字尾')
})

test('learned words with sound can be stepped through on the listening page', async () => {
  const audible = { ...word, audio: { start: 0, end: 1 }, status: 'learning', known: false, dueInDays: 7 }
  const silent = { ...audible, id: 8, headword: 'refit', audio: null }
  const last = { ...audible, id: 9, headword: 'remake' }
  const days = [{ date: '2026-03-09', words: [audible, silent, last] }]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days, lookalikes: [], oftenForgotten: [], forgottenLately: [], sectionsLately: [], recall: { reviewed: 0, remembered: 0 }, recallBefore: { reviewed: 0, remembered: 0 }, firmCount: 0, upcoming: [] } }]
  open('/learned')
  await userEvent.click(await screen.findByRole('link', { name: '連續播放' }))
  expect(await screen.findByRole('heading', { name: 'refillable' })).toBeInTheDocument()
  expect(screen.getByText('還剩 2 個')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(screen.getByRole('heading', { name: 'remake' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '下一個' })).toBeDisabled()
  await userEvent.click(screen.getByRole('link', { name: '離開，進度已保留' }))
  await userEvent.click(await screen.findByRole('link', { name: '連續播放' }))
  expect(await screen.findByRole('heading', { name: 'remake' })).toBeInTheDocument()
})

test('the next episode comes first, then what was missed, while the episode waits where stories are suggested', async () => {
  const story = { title: 'The Lamp 1', translation: '燈 1：門（連載）', page: 1, extra: true, own: false, finished: false }
  const missedPassage = { ...story, title: 'Lift Repairs', translation: '電梯維修（公告）', finished: true, gapCount: 4, gapsMissed: 2, missedOn: '2026-03-01' }
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [{ ...story, id: 3 }, { ...missedPassage, id: 4 }, { ...missedPassage, id: 5, missedOn: '2026-03-02' }] } }]
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, date: '2026-03-12', learnedThroughPage: 5, learnedCount: 12, reviewsDue: 0, reviewsInRound: 0, reviewedToday: 4 } }]
  localStorage.setItem('missed-uses', JSON.stringify([{ wordId: 7, clue: 'preposition', on: '2026-03-01' }]))
  open('/')
  expect(await screen.findByRole('link', { name: /^讀第 1 集/ })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /The Lamp 1 讀第 1 集/ })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '推薦別的' }))
  expect(screen.getByRole('link', { name: /^再考這 1 個/ })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /The Lamp 1 讀第 1 集/ })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '推薦別的' }))
  expect(screen.getByText('「Lift Repairs」上次錯了 2 格，之後還有 1 篇')).toBeInTheDocument()
})

test('before an exam, letters and questions about use take turns ahead of the serial', async () => {
  const letter = { id: 4, title: 'Lift Repairs', translation: '電梯維修（公告）', page: 1, extra: true, own: false, finished: false, questionCount: 4, gapCount: 3 }
  const episode = { ...letter, id: 3, title: 'The Lamp 1', translation: '燈 1：門（連載）', questionCount: 0, gapCount: 0 }
  const forms = Array.from({ length: 12 }, (_, index) => ({ ...word, id: index + 1, status: 'learning', known: false, dueInDays: 7, wordForm: { text: 'A slow *change*.', translation: '緩慢的改變。', forms: [], explanation: '' } }))
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [episode, letter] } }]
  replies['GET /api/learned'] = [{ status: 200, body: { ...learnedLately, wordForms: forms, patterns: forms.map((item) => ({ ...item, pattern: { text: 'depend *on* it', translation: '靠它', distractors: [], explanation: '' } })) } }]
  const done = { ...summary, targetDate: '2099-06-01', learnedThroughPage: 5, learnedCount: 40, reviewsDue: 0, reviewsInRound: 0, reviewedToday: 4 }
  replies['GET /api/summary'] = [{ status: 200, body: { ...done, date: '2026-03-12' } }]
  open('/')
  expect(await screen.findByText(/電梯維修（公告），有閱讀測驗 4 題、段落填空 3 格/)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /The Lamp 1 讀第 1 集/ })).toBeInTheDocument()
  cleanup()
  replies['GET /api/summary'] = [{ status: 200, body: { ...done, date: '2026-03-13' } }]
  open('/')
  expect(await screen.findByRole('link', { name: /^混著考 10 題/ })).toBeInTheDocument()
})

test('all recently learned words can be played in one go', async () => {
  const audible = { ...word, audio: { start: 0, end: 1 }, status: 'learning', known: false, dueInDays: 7 }
  const days = [
    { date: '2026-03-09', words: [audible] },
    { date: '2026-03-08', words: [{ ...audible, id: 9, headword: 'remake' }] },
  ]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days, lookalikes: [], oftenForgotten: [], forgottenLately: [], sectionsLately: [], recall: { reviewed: 0, remembered: 0 }, recallBefore: { reviewed: 0, remembered: 0 }, firmCount: 0, upcoming: [] } }]
  open('/learned')
  await userEvent.click(await screen.findByRole('link', { name: '連續播放，最近學的 2 個' }))
  expect(await screen.findByText('還剩 2 個')).toBeInTheDocument()
})

test('hearing sentences comes first every third day unless reviews only show the word', async () => {
  const audible = { ...word, examples: [{ text: 'It is refillable.', translation: '可以補充。', focus: ['refillable'], audio: { start: 0, end: 1 } }], status: 'learning', known: false, dueInDays: 7 }
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, date: '2026-03-11', learnedCount: 12, forgottenCount: 6, reviewsDue: 0, reviewsInRound: 0, reviewedToday: 4 } }]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-11', days: [{ date: '2026-03-10', words: [audible] }], oftenForgotten: [], lookalikes: [] } }]
  open('/')
  expect(await screen.findByRole('link', { name: /^聽 1 句/ })).toBeInTheDocument()
  cleanup()
  localStorage.setItem('review-with-sentences', 'off')
  open('/')
  expect(await screen.findByRole('link', { name: /^練常忘的 6 個/ })).toBeInTheDocument()
})

test('those who listen are offered the recent words as a playlist, and come back to today', async () => {
  localStorage.setItem('auto-play-pronunciation', 'on')
  const audible = { ...word, audio: { start: 0, end: 1 }, status: 'learning', known: false, dueInDays: 7 }
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedCount: 12, forgottenCount: 6, reviewsDue: 0, reviewsInRound: 0, reviewedToday: 4 } }]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words: [audible] }], oftenForgotten: [], lookalikes: [] } }]
  open('/')
  await userEvent.click(await screen.findByRole('button', { name: '推薦別的' }))
  await userEvent.click(screen.getByRole('link', { name: /^連續播放 1 個/ }))
  expect(await screen.findByText('還剩 1 個')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: '離開，進度已保留' }))
  expect(await screen.findByRole('heading', { name: '還有時間的話' })).toBeInTheDocument()
  cleanup()
  markDone(listeningPath('recent'))
  open('/')
  expect(await screen.findByRole('link', { name: /^練常忘的 6 個/ })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '推薦別的' })).not.toBeInTheDocument()
})

const doneToday = { ...summary, learnedCount: 30, reviewsDue: 0, reviewsInRound: 0, reviewedToday: 4 }
const examTakenToday = { status: 200, body: { results: [{ id: 'exam', date: '2026-03-10', correct: 15, total: 20 }] } }
const missedOn = (day: string) => localStorage.setItem('missed-uses', JSON.stringify([{ wordId: 7, clue: 'preposition', on: day }]))
const missedNow = () => JSON.parse(localStorage.getItem('missed-uses') ?? '[]') as { wordId: number; clue: string; on: string }[]

test('a preposition missed in practice waits until the next day', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: doneToday }]
  await openPrepositionPractice()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'among' }))
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(missedNow()).toMatchObject([{ wordId: 7, clue: 'preposition' }])
  expect(JSON.parse(localStorage.getItem('use-results')!)).toEqual({ preposition: [false] })
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'at' }))
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(missedNow()).toHaveLength(1)
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('link', { name: '回到今天' }))
  await screen.findByRole('heading', { name: '今天的練習' })
  expect(screen.queryByRole('link', { name: /^再考這 1 個/ })).not.toBeInTheDocument()
})

test('what was missed the day before is asked again in the same way with another sentence', async () => {
  missedOn('2026-03-01')
  const learned = { ...word, pattern: wordPattern, status: 'learning', known: false, dueInDays: 7, affix: 're-', via: null }
  replies['GET /api/summary'] = [{ status: 200, body: doneToday }]
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: [learned, { ...learned, id: 8, headword: 'lamp' }], readings: [] } }]
  open('/')
  await userEvent.click(await screen.findByRole('link', { name: /^再考這 1 個/ }))
  expect(await screen.findByRole('heading', { name: '空格裡是哪一個介系詞？' })).toBeInTheDocument()
  expect(screen.getByText('還剩 1 個')).toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'at' }))
  expect(screen.getByText(wordPattern.again.translation)).toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(missedNow()).toEqual([])
  await userEvent.click(screen.getByRole('button', { name: /復原/ }))
  expect(missedNow()).toHaveLength(1)
  expect(screen.getByRole('heading', { name: '空格裡是哪一個介系詞？' })).toBeInTheDocument()
})

test.each([
  ['a right answer', 'at'],
  ['a wrong answer', 'among'],
])('taking back %s asks the same question again when the word was missed in two ways', async (_, picked) => {
  localStorage.setItem('missed-uses', JSON.stringify(['preposition', 'near-synonym'].map((clue) => ({ wordId: 7, clue, on: '2026-03-01' }))))
  const learned = { ...word, pattern: wordPattern, nearSynonym, status: 'learning', known: false, dueInDays: 7, affix: 're-', via: null }
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: [learned, { ...learned, id: 8, headword: 'lamp' }], readings: [] } }]
  open('/practice/missed-uses')
  const question = { name: '空格裡是哪一個介系詞？' }
  await screen.findByRole('heading', question)
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: picked }))
  await userEvent.click(screen.getByRole('button', { name: /復原/ }))
  expect(screen.getByRole('heading', question)).toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: picked }))
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  await userEvent.click(await screen.findByRole('button', { name: /復原/ }))
  expect(screen.getByRole('heading', question)).toBeInTheDocument()
})

test('a question missed again comes back in the same way when the word was missed in two ways', async () => {
  localStorage.setItem('missed-uses', JSON.stringify(['preposition', 'near-synonym'].map((clue) => ({ wordId: 7, clue, on: '2026-03-01' }))))
  const learned = { ...word, pattern: wordPattern, nearSynonym, status: 'learning', known: false, dueInDays: 7, affix: 're-', via: null }
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: [learned], readings: [] } }]
  open('/practice/missed-uses')
  await screen.findByRole('heading', { name: '空格裡是哪一個介系詞？' })
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'among' }))
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(screen.getByText('再問 1 個')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '空格裡是哪一個介系詞？' })).toBeInTheDocument()
})

test('a question answered before comes back with its other sentence, also when taken back', async () => {
  localStorage.setItem('use-sentences', JSON.stringify({ 'preposition 7': true }))
  await openPrepositionPractice()
  const answerIt = async () => {
    await pastDoubleTap()
    await userEvent.click(screen.getByRole('button', { name: 'at' }))
    expect(screen.getByText(wordPattern.again.translation)).toBeInTheDocument()
  }
  await answerIt()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(JSON.parse(localStorage.getItem('use-sentences')!)).toEqual({ 'preposition 7': false })
  await userEvent.click(screen.getByRole('button', { name: /復原/ }))
  await answerIt()
})

test('a retest lists the sentence that was asked this time', async () => {
  localStorage.setItem('missed-uses', JSON.stringify([{ wordId: 7, clue: 'near-synonym', on: '2026-03-01' }]))
  const learned = { ...word, nearSynonym, status: 'learning', known: false, dueInDays: 7, affix: 're-', via: null }
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: [learned], readings: [] } }]
  open('/practice/missed-uses')
  for (const name of ['reusable', word.headword]) {
    await pastDoubleTap()
    await userEvent.click(await screen.findByRole('button', { name }))
    await pastDoubleTap()
    await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  }
  expect(await screen.findByRole('heading', { name: /一次就(記得|猜對)/ })).toBeInTheDocument()
  expect(screen.getByText(nearSynonym.difference).parentElement).toHaveTextContent(nearSynonym.again.text)
})

test('missed questions asked again can be left halfway without losing the ones missed twice', async () => {
  localStorage.setItem('missed-uses', JSON.stringify([7, 8].map((wordId) => ({ wordId, clue: 'preposition', on: '2026-03-01' }))))
  const learned = { ...word, pattern: wordPattern, status: 'learning', known: false, dueInDays: 7, affix: 're-', via: null }
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: [learned, { ...learned, id: 8 }], readings: [] } }]
  open('/practice/missed-uses')
  await screen.findByText('還剩 2 個')
  for (const wrong of ['among', 'among']) {
    await pastDoubleTap()
    await userEvent.click(screen.getByRole('button', { name: wrong }))
    await pastDoubleTap()
    await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  }
  cleanup()
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: [learned, { ...learned, id: 8 }], readings: [] } }]
  open('/practice/missed-uses')
  expect(await screen.findByText('再問 2 個')).toBeInTheDocument()
})

test('the kind missed most is offered first with the reason, and listening is offered too', async () => {
  localStorage.setItem('use-results', JSON.stringify({ preposition: [...Array(8).fill(false), true, true], 'word-form': Array(10).fill(true) }))
  const learned = { ...word, status: 'learning', known: false, dueInDays: 7 }
  const heard = { ...learned, examples: [{ text: 'It is refillable.', translation: '可以補充。', focus: ['refillable'], audio: { start: 0, end: 1 } }] }
  replies['GET /api/exam-results'] = [examTakenToday]
  replies['GET /api/summary'] = [{ status: 200, body: { ...doneToday, forgottenCount: 6 } }]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words: [heard] }], oftenForgotten: [], lookalikes: [], patterns: [learned], wordForms: [learned] } }]
  open('/')
  expect(await screen.findByText('「選介系詞」最近錯得最多，10 題第一次就對 2 題')).toBeInTheDocument()
  const seen: (string | null)[] = []
  for (let turn = 0; turn < 4; turn += 1) {
    await userEvent.click(screen.getByRole('button', { name: '推薦別的' }))
    seen.push(screen.getByRole('heading', { name: '還有時間的話' }).parentElement!.querySelector('a .font-bold')!.textContent)
  }
  expect(seen).toEqual(['練常忘的 6 個', '選詞性 1 題', '聽 1 句', '選介系詞 1 題'])
})

test('a finished day offers the kinds of questions that test how words are used', async () => {
  const learned = { ...word, status: 'learning', known: false, dueInDays: 7 }
  replies['GET /api/exam-results'] = [examTakenToday]
  replies['GET /api/summary'] = [{ status: 200, body: doneToday }]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [], oftenForgotten: [], lookalikes: [], patterns: [learned], wordForms: [learned] } }]
  open('/')
  expect(await screen.findByRole('link', { name: /^選詞性 1 題/ })).toHaveAttribute('href', '/practice/word-forms')
  await userEvent.click(screen.getByRole('button', { name: '推薦別的' }))
  expect(screen.getByRole('link', { name: /^選介系詞 1 題/ })).toHaveAttribute('href', '/practice/patterns')
})

test('words that are firm are asked in Chinese for the English word', async () => {
  const collocation = { phrase: 'hold a refillable', meaning: '拿著可補充的', text: 'Please hold the refillable cup.', translation: '請拿著可以補充的杯子。', focus: ['hold'], wrong: ['do', 'say', 'run'] }
  const firmWords = [1, 2, 3, 4, 5].map((id) => ({ ...word, id, collocation, status: 'learning', known: false, dueInDays: 60 }))
  replies['GET /api/exam-results'] = [examTakenToday]
  replies['GET /api/summary'] = [{ status: 200, body: doneToday }]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [], oftenForgotten: [], lookalikes: [], firmWords } }]
  open('/')
  await userEvent.click(await screen.findByRole('link', { name: /^想 5 個/ }))
  expect(await screen.findByText('例如「拿著可補充的」')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: '空格，r 開頭，10 個字母' })).toBeInTheDocument()
  expect(screen.queryByText('refillable')).not.toBeInTheDocument()
})

test('a firm word not recalled in English is only listed, with nothing promised for later', async () => {
  const firmWords = [{ ...word, status: 'learning', known: false, dueInDays: 60 }]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [], oftenForgotten: [], lookalikes: [], firmWords } }]
  open('/practice/firm')
  await screen.findByRole('button', { name: /看答案/ })
  await userEvent.keyboard(' 1')
  expect(await screen.findByText('再問 1 個')).toBeInTheDocument()
  await userEvent.keyboard(' 2')
  expect(await screen.findByRole('heading', { name: '還不熟的 1 個' })).toBeInTheDocument()
  expect(screen.queryByText(/上次答錯的/)).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /明天複習/ })).not.toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '再練這 1 個' }))
  await screen.findByRole('button', { name: /看答案/ })
  await userEvent.keyboard(' 2')
  expect(await screen.findByRole('heading', { name: /一次就記得/ })).toBeInTheDocument()
  expect(screen.queryByText('剛看過答案，這次不算')).not.toBeInTheDocument()
})

test('ten mixed questions keep their kinds when left halfway', async () => {
  const wordForm = { text: 'They refilled it quickly.', translation: '很快。', focus: ['quickly'], reason: '理由。', forms: ['quickly', 'quick', 'quickness', 'quicken'].map((term) => ({ term, partOfSpeech: '副', meaning: '快' })) }
  const learned = Array.from({ length: 10 }, (_, place) => ({ ...word, id: 20 + place, status: 'learning', known: false, dueInDays: 7, pattern: wordPattern, wordForm }))
  const body = { today: '2026-03-10', days: [], oftenForgotten: [], lookalikes: [], patterns: learned, wordForms: learned }
  replies['GET /api/exam-results'] = [examTakenToday]
  replies['GET /api/summary'] = [{ status: 200, body: doneToday }]
  replies['GET /api/learned'] = [{ status: 200, body }]
  open('/')
  await userEvent.click(await screen.findByRole('link', { name: /^混著考 10 題/ }))
  await screen.findByText('還剩 10 個')
  const isPreposition = () => screen.queryByRole('heading', { name: '空格裡是哪一個介系詞？' }) !== null
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: isPreposition() ? 'with' : 'quickly' }))
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(screen.getByText('還剩 9 個')).toBeInTheDocument()
  const { asks } = JSON.parse(localStorage.getItem('practices')!).value['mixed-uses']
  expect(new Set(Object.values(asks))).toEqual(new Set(['preposition', 'word-form']))
  const wasPreposition = isPreposition()
  cleanup()
  replies['GET /api/learned'] = [{ status: 200, body }]
  open('/practice/mixed-uses')
  expect(await screen.findByText('還剩 9 個')).toBeInTheDocument()
  expect(isPreposition()).toBe(wasPreposition)
})

test('a practice done today is not suggested again today', async () => {
  const learned = { ...word, status: 'learning', known: false, dueInDays: 7 }
  keep('practices-done', ['forgotten'])
  replies['GET /api/exam-results'] = [examTakenToday]
  replies['GET /api/summary'] = [{ status: 200, body: { ...doneToday, learnedCount: 60, forgottenCount: 2 } }]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [], oftenForgotten: [], lookalikes: [], patterns: [learned], wordForms: [] } }]
  open('/')
  expect(await screen.findByRole('link', { name: /^選介系詞 1 題/ })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /^練常忘的 2 個/ })).not.toBeInTheDocument()
})

test('questions about grammar wait until thirty words are learned', async () => {
  const learned = { ...word, status: 'learning', known: false, dueInDays: 7 }
  replies['GET /api/summary'] = [{ status: 200, body: { ...doneToday, learnedCount: 10, forgottenCount: 2 } }]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [], oftenForgotten: [], lookalikes: [], patterns: [learned], wordForms: [learned] } }]
  open('/')
  expect(await screen.findByRole('link', { name: /^練常忘的 2 個/ })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '推薦別的' })).not.toBeInTheDocument()
})

test('the Chinese of a sentence can be read before choosing', async () => {
  await openPrepositionPractice()
  expect(screen.queryByText(wordPattern.translation)).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '看句子的中文' }))
  expect(screen.getByText(wordPattern.translation)).toBeInTheDocument()
})

test('a sentence can be kept once it is answered, with its Chinese and the word it is about', async () => {
  const kept = { id: 'a', text: wordPattern.text, translation: wordPattern.translation, source: 'refillable' }
  replies['GET /api/kept-sentences'] = [{ status: 200, body: { sentences: [] } }, { status: 200, body: { sentences: [kept] } }]
  replies['PUT /api/kept-sentences'] = [{ status: 204 }]
  await openPrepositionPractice()
  expect(screen.queryByRole('button', { name: '留下這一句' })).not.toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: wordPattern.focus[0] }))
  await userEvent.click(await screen.findByRole('button', { name: '留下這一句' }))
  expect(await screen.findByRole('button', { name: '不留這一句了' })).toBeInTheDocument()
  expect(requests.findLast(({ key }) => key.startsWith('PUT /api/kept-sentences/'))?.body).toEqual({ text: wordPattern.text, translation: wordPattern.translation, source: 'refillable' })
  expect(screen.getByRole('button', { name: '下一個' })).toBeInTheDocument()
})

test('a word is practised with the word it usually goes with, and its phrase shows on its card', async () => {
  const collocation = { phrase: 'hold a refillable', meaning: '拿著可補充的', text: 'Please hold the refillable cup.', translation: '請拿著可以補充的杯子。', focus: ['hold'], wrong: ['do', 'say', 'run'], tip: '拿著東西用 hold。', again: { text: 'I hold my refillable pen.', translation: '我拿著筆。', focus: ['hold'] } }
  const learned = { ...word, status: 'learning', known: false, dueInDays: 7, collocation }
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [], lookalikes: [], oftenForgotten: [], collocations: [learned] } }]
  open('/practice/collocations')
  expect(await screen.findByRole('heading', { name: '空格裡用哪一個字才對？' })).toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'do' }))
  expect(screen.getByRole('status')).toHaveTextContent('答錯了')
  expect(screen.getByText('hold a refillable')).toBeInTheDocument()
  expect(screen.getByText('拿著東西用 hold。')).toBeInTheDocument()
  expect(screen.getByText('正確答案：').parentElement).toHaveTextContent('正確答案：hold')
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(missedNow()).toMatchObject([{ wordId: 7, clue: 'collocation' }])
  expect(screen.getByText('再問 1 個')).toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'run' }))
  expect(screen.getByRole('status')).toHaveTextContent('答錯了，明天再問一次')
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  expect(await screen.findByRole('heading', { name: /一次就(記得|猜對)/ })).toBeInTheDocument()
  expect(screen.getByText('hold a refillable')).toBeInTheDocument()
})

test('questions missed on another device are asked again here, and the answer is sent back', async () => {
  localStorage.setItem('missed-uses', JSON.stringify([{ wordId: 8, clue: 'word-form', on: '2026-03-01' }]))
  replies['GET /api/use-answers'] = [{ status: 200, body: { missed: [{ wordId: 7, clue: 'preposition', on: '2026-03-02' }], results: { preposition: [false] } } }, { status: 200, body: { missed: [], results: { preposition: [false, true] } } }]
  const learned = { ...word, pattern: wordPattern, status: 'learning', known: false, dueInDays: 7, affix: 're-', via: null }
  replies['GET /api/offline-copy'] = [{ status: 200, body: { words: [learned, { ...learned, id: 8 }], readings: [] } }]
  open('/practice/missed-uses')
  await screen.findByText('還剩 1 個')
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: 'at' }))
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  await waitFor(() => expect(requests.find(({ key }) => key.startsWith('PUT /api/use-answers/'))?.body).toEqual({ wordId: 7, clue: 'preposition', isRight: true }))
  expect(missedNow()).toEqual([])
})

test('the practice page starts with what is recommended and goes on with a started round first', async () => {
  const forgotten = [7, 8].map((id) => ({ ...word, id, headword: `refill${id}`, status: 'learning', known: false, dueInDays: 7, times: 2 }))
  const recall = { reviewed: 50, remembered: 42 }
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedCount: 25, forgottenCount: 2 } }]
  replies['GET /api/learned'] = [{ status: 200, body: { ...learnedLately, oftenForgotten: forgotten, forgottenLately: forgotten, wordForms: forgotten, recall } }]
  open('/learned')
  expect(await screen.findByRole('link', { name: /^練常忘的 2 個/ })).toHaveAttribute('href', '/practice/forgotten')
  expect(screen.queryByRole('link', { name: /^常忘記的/ })).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: '30 天記得 84%' })).toHaveAttribute('href', '/calendar')
  const exam = screen.getByRole('link', { name: '小考，20 題' })
  expect(exam).toHaveAttribute('href', '/exam')
  expect(exam.compareDocumentPosition(screen.getByRole('heading', { name: '換個考法' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  await userEvent.click(screen.getByRole('link', { name: '7 天內忘過的，練習這 2 個' }))
  await userEvent.click(await screen.findByRole('button', { name: /^看英文，想意思/ }))
  await userEvent.keyboard(' ')
  await userEvent.keyboard('2')
  await userEvent.click(screen.getByRole('link', { name: '離開，進度已保留' }))
  expect(await screen.findByRole('link', { name: '接著練，還剩 1 個7 天內忘過的' })).toHaveAttribute('href', '/practice/week')
  expect(screen.queryByRole('link', { name: /^7 天內忘過的/ })).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: '常忘記的，練習這 2 個' })).toBeInTheDocument()
  await showLists('再練一次')
  expect(screen.getByRole('button', { name: '7 天內忘過的，2 個' })).toBeInTheDocument()
})

test('a started exam is offered once, at the top', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedCount: 25 } }]
  replies['GET /api/learned'] = [{ status: 200, body: learnedLately }]
  keep('exam', { questions: [], answers: [], submitted: false })
  open('/learned')
  expect(await screen.findByRole('link', { name: '接著考小考還沒交卷' })).toHaveAttribute('href', '/exam')
  expect(screen.queryByRole('link', { name: /^接著小考/ })).not.toBeInTheDocument()
})

test('with nothing else to recommend, the latest words come first', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedCount: 1 } }]
  replies['GET /api/learned'] = [{ status: 200, body: learnedLately }]
  open('/learned')
  expect(await screen.findByRole('link', { name: '練習 1 個昨天學的' })).toHaveAttribute('href', '/practice/2026-03-09')
})

test('coming from today for every practice lands on the kinds', async () => {
  const scrolled: string[] = []
  HTMLElement.prototype.scrollIntoView = function (this: HTMLElement) {
    scrolled.push(this.textContent ?? '')
  }
  const forgotten = [7, 8].map((id) => ({ ...word, id, status: 'learning', known: false, dueInDays: 7, times: 2 }))
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedCount: 25, forgottenCount: 2, reviewsDue: 0, reviewsInRound: 0, reviewedToday: 4 } }]
  replies['GET /api/learned'] = [{ status: 200, body: { ...learnedLately, oftenForgotten: forgotten, wordForms: forgotten } }]
  open('/')
  await userEvent.click(await screen.findByRole('link', { name: '看全部的練習' }))
  await waitFor(() => expect(scrolled[0]).toMatch(/^再練一次/))
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView')
})

test('someone who has only picked out known words is told where they are', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedCount: 40, knownCount: 40 } }]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [], lookalikes: [], oftenForgotten: [], forgottenLately: [], sectionsLately: [], recall: { reviewed: 0, remembered: 0 }, recallBefore: { reviewed: 0, remembered: 0 }, firmCount: 0, upcoming: [] } }]
  open('/learned')
  expect(await screen.findByRole('link', { name: '開始學' })).toHaveAttribute('href', '/study')
  expect(screen.getByRole('link', { name: '早就會的 40 個在全書' })).toHaveAttribute('href', '/book')
})

test('after choosing, the question and the options stay where they are and the page does not scroll', async () => {
  const animate = followAnimations(false)
  await openPrepositionPractice()
  expect(await screen.findByRole('button', { name: 'into' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '下一個' })).not.toBeInTheDocument()
  vi.mocked(window.scrollTo).mockClear()
  await userEvent.keyboard('1')
  expect(await screen.findByRole('button', { name: '下一個' })).toBeInTheDocument()
  expect(window.scrollTo).not.toHaveBeenCalled()
  expect(animate).not.toHaveBeenCalled()
  expect(screen.getByRole('heading', { name: '空格裡是哪一個介系詞？' })).toBeVisible()
  expect(screen.queryByRole('button', { name: /^答(對|錯)了/ })).not.toBeInTheDocument()
})

test('the reason comes right after the verdict, and short options leave room for the longest one', async () => {
  const tip = '在哪個地方補充，用 at。'
  const learned = { ...word, status: 'learning', known: false, dueInDays: 7 }
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words: [{ ...learned, pattern: { ...wordPattern, tip } }] }], oftenForgotten: [] } }]
  open('/practice/2026-03-09')
  await pickClue(/^選介系詞/)
  const option = await screen.findByRole('button', { name: 'into' })
  expect(option.closest('ul')).toHaveStyle({ '--longest': '5.6ch' })
  await userEvent.keyboard('1')
  const reason = await screen.findByText(tip)
  expect(reason.compareDocumentPosition(screen.getByText('refillable at')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(reason.compareDocumentPosition(screen.getByText(wordPattern.translation)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

test('the verdict takes the focus and is read once, and taking the answer back returns to the question', async () => {
  await openPrepositionPractice()
  const option = await screen.findByRole('button', { name: 'into' })
  const question = screen.getByRole('heading', { name: '空格裡是哪一個介系詞？' })
  await pastDoubleTap()
  await userEvent.click(option)
  const verdict = screen.getByRole('status')
  expect(verdict).toHaveFocus()
  expect(verdict).toHaveAttribute('aria-live', 'off')
  await userEvent.keyboard('z')
  expect(question).toHaveFocus()
  await userEvent.keyboard('1')
  expect(screen.getByRole('status')).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  expect(await screen.findByRole('heading', { level: 1 })).toHaveFocus()
  expect(question).not.toBeInTheDocument()
})

test('options that start below the screen are counted, and one tap shows them', async () => {
  const places = vi.spyOn(Element.prototype, 'getBoundingClientRect')
  onTestFinished(() => places.mockRestore())
  let scrolled = 0
  places.mockImplementation(function (this: Element) {
    if (!this.matches('li')) return new DOMRect(0, 0, 300, 500)
    const place = [...this.parentElement!.children].indexOf(this)
    return new DOMRect(0, window.innerHeight - 340 + place * 100 - scrolled, 300, 80)
  })
  await openPrepositionPractice()
  const more = await screen.findByRole('button', { name: '還有 1 個選項' })
  const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined)
  await userEvent.click(more)
  expect(scrollIntoView).toHaveBeenCalledOnce()
  scrolled = 200
  fireEvent.scroll(window)
  expect(screen.queryByRole('button', { name: /個選項$/ })).not.toBeInTheDocument()
})

test('a key piece below the screen starts beside the next button and is one tap away', async () => {
  followAnimations(true)
  await openPrepositionPractice()
  await screen.findByRole('button', { name: 'into' })
  const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined)
  const places = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return new DOMRect(0, this.matches('[data-key-piece]') ? 900 : 500, 300, 40)
  })
  await userEvent.keyboard('1')
  const toExplanation = await screen.findByRole('button', { name: /^答(對|錯)了\s*refillable at 可以在……補充$/ })
  await pastDoubleTap()
  await userEvent.click(toExplanation)
  expect(scrollIntoView.mock.contexts).toEqual([screen.getByRole('status')])
  places.mockRestore()
  fireEvent.scroll(window)
  expect(screen.queryByRole('button', { name: /^答(對|錯)了/ })).not.toBeInTheDocument()
})

test('a key piece that is cut in half offers to go on reading until all of it is on the screen', async () => {
  followAnimations(true)
  await openPrepositionPractice()
  await screen.findByRole('button', { name: 'into' })
  const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => undefined)
  onTestFinished(() => scrollBy.mockRestore())
  const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined)
  let [verdictTop, pieceTop] = [350, 380]
  const places = vi.spyOn(Element.prototype, 'getBoundingClientRect')
  onTestFinished(() => places.mockRestore())
  places.mockImplementation(function (this: Element) {
    if (this.matches('[data-key-piece]')) return new DOMRect(0, pieceTop, 300, 200)
    return new DOMRect(0, this.matches('[data-verdict]') ? verdictTop : 500, 300, 40)
  })
  await userEvent.keyboard('1')
  const goOn = await screen.findByRole('button', { name: '繼續看' })
  expect(screen.queryByRole('button', { name: /^答(對|錯)了/ })).not.toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(goOn)
  expect(scrollIntoView.mock.contexts).toEqual([screen.getByRole('status')])
  verdictTop = 16
  await userEvent.click(goOn)
  expect(scrollBy).toHaveBeenCalledOnce()
  pieceTop = 40
  fireEvent.scroll(window)
  expect(screen.queryByRole('button', { name: '繼續看' })).not.toBeInTheDocument()
})

const fullyKnown = {
  ...learnedLately.days[0].words[0],
  pattern: wordPattern,
  audio: { start: 0, end: 1 },
  newSentence: { text: 'The cup is refillable.', translation: '杯子可以補充。', focus: ['refillable'] },
}

test('the way to practise starts with one tap, under what will be practised and how many', async () => {
  replies['GET /api/audio/1'] = [{ status: 404 }]
  replies['GET /api/learned'] = [{ status: 200, body: { ...learnedLately, days: [{ date: '2026-03-09', words: [fullyKnown, { ...word, id: 8, headword: 'lamp', status: 'learning', known: false, dueInDays: 7 }] }] } }]
  open('/practice/recent')
  expect(await screen.findByRole('heading', { level: 1, name: '最近學的' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 2, name: '要怎麼練習？' })).toBeInTheDocument()
  expect(screen.getByText('2 個')).toBeInTheDocument()
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  expect(screen.queryByText(/還剩/)).not.toBeInTheDocument()
  const main = screen.getByRole('button', { name: /開始$/ })
  expect(main).toHaveTextContent('看英文，想意思')
  expect(screen.queryByRole('button', { name: /^選介系詞/ })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /^其他 \d 種練法$/ }))
  expect(screen.getByRole('button', { name: /開始$/ })).toBe(main)
  expect(screen.getByRole('button', { name: /^選介系詞/ })).toHaveTextContent('1 個')
  await userEvent.click(main)
  expect(screen.getByRole('progressbar', { name: '練習進度' })).toBeInTheDocument()
  expect(screen.getByText('還剩 2 個')).toBeInTheDocument()
})

test('each way is drawn with words of the set, never the spelling and the meaning of the same one', async () => {
  const words = [
    ['harbor', '港口'],
    ['lantern', '燈籠'],
    ['meadow', '草地'],
    ['orchard', '果園'],
  ].map(([headword, meaning], index) => ({ ...word, id: index + 1, headword, senses: [{ partOfSpeech: '名', meaning }], examples: [], parts: null, status: 'learning', known: false, dueInDays: 7 }))
  replies['GET /api/learned'] = [{ status: 200, body: { ...learnedLately, days: [{ date: '2026-03-09', words }] } }]
  open('/practice/recent')
  const main = await screen.findByRole('button', { name: /開始$/ })
  const spelled = words.filter(({ headword }) => document.body.textContent?.includes(headword))
  const meant = words.filter(({ senses }) => document.body.textContent?.includes(senses[0].meaning))
  expect(spelled).toHaveLength(1)
  expect(meant).toHaveLength(1)
  expect(meant).not.toEqual(spelled)
  expect(main).toHaveTextContent(spelled[0].headword)
  expect(screen.getByRole('button', { name: /^看中文和構詞，想單字/ })).toHaveTextContent(meant[0].senses[0].meaning)
})

test('the way used last time comes first and starts from the keyboard', async () => {
  localStorage.setItem('practice-clue', 'new-sentence')
  replies['GET /api/audio/1'] = [{ status: 404 }]
  replies['GET /api/learned'] = [{ status: 200, body: { ...learnedLately, days: [{ date: '2026-03-09', words: [fullyKnown] }] } }]
  open('/practice/recent')
  expect(await screen.findByRole('button', { name: /開始$/ })).toHaveTextContent('看沒讀過的句子，想單字')
  await userEvent.keyboard(' ')
  expect(await screen.findByRole('button', { name: /看答案/ })).toBeInTheDocument()
  expect(document.body).toHaveTextContent('The cup is')
})

test('a second tap on the last answer does not start another round', async () => {
  replies['GET /api/learned'] = [{ status: 200, body: { ...learnedLately, wordForms: [], patterns: [{ ...word, status: 'learning', known: false, dueInDays: 7, pattern: wordPattern }] } }]
  open('/practice/patterns')
  for (let asked = 0; asked < 2; asked += 1) {
    await pastDoubleTap()
    await userEvent.click(await screen.findByRole('button', { name: 'into' }))
    await pastDoubleTap()
    await userEvent.click(screen.getByRole('button', { name: '下一個' }))
  }
  await userEvent.click(await screen.findByRole('button', { name: '再練這 1 個' }))
  expect(screen.getByRole('heading', { name: '1 個一次就記得 0 個' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: '回到今天' }))
  expect(screen.getByRole('heading', { name: '1 個一次就記得 0 個' })).toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '再練這 1 個' }))
  expect(await screen.findByRole('button', { name: 'into' })).toBeInTheDocument()
})
