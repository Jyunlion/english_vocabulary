import { fireEvent, cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, onTestFinished, test, vi } from 'vitest'
import { answer, keepPractice, startPractice } from '@/features/learned/kept-practice'
import { section, word, summary, replies, requests, open, pastDoubleTap } from './app-test-kit'

test('signing in shows why a password was refused, then opens today', async () => {
  replies['GET /api/session'] = [{ status: 401, body: { detail: '請先登入。' } }]
  replies['POST /api/session'] = [{ status: 401, body: { detail: '密碼不對，請再輸入一次。' } }, { status: 204 }]
  open('/')
  await userEvent.type(await screen.findByLabelText('密碼'), 'guess')
  await userEvent.click(screen.getByRole('button', { name: '登入' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('密碼不對')
  await userEvent.click(screen.getByRole('button', { name: '登入' }))
  expect(await screen.findByRole('heading', { name: '複習 1 個' })).toBeInTheDocument()
  expect(await screen.findByRole('heading', { name: '連續 3 天' })).toBeInTheDocument()
})

test('a large backlog is drawn beside the reviews and explained when pressed', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 180, reviewsInRound: 30 } }]
  open('/')
  const reviews = await screen.findByRole('button', { name: '30 複習，看原因' })
  expect(reviews).toHaveTextContent('30複習之後 150')
  expect(screen.queryByText(/先複習最容易忘的/)).not.toBeInTheDocument()
  await userEvent.click(reviews)
  expect(screen.getByText('先複習最容易忘的。其他的之後幾天會輪到。')).toBeInTheDocument()
  expect(reviews).toHaveAttribute('aria-expanded', 'true')
  await userEvent.click(reviews)
  expect(screen.queryByText(/先複習最容易忘的/)).not.toBeInTheDocument()
})

test('today shows what was gained in the last week', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, weekLearned: 12, weekFirm: 4 } }]
  open('/')
  expect(await screen.findByText('最近 7 天新學 12 個，記牢 4 個')).toBeInTheDocument()
})

test('a growing backlog explains why there are fewer new words', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, newPerDay: 10, reviewsDue: 90, reviewsInRound: 30, newInRound: 5, newGoal: 5 } }]
  open('/')
  await userEvent.click(await screen.findByRole('button', { name: '5 新單字，看原因' }))
  expect(screen.getByText('複習比較多，今天一共學 5 個新單字，複習變少以後再加回 10 個。')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '30 複習，看原因' }))
  expect(screen.queryByText(/今天一共學/)).not.toBeInTheDocument()
})

test('reviews beyond the finished round wait until the new words are done', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 7, reviewsInRound: 0, newInRound: 8, reviewedToday: 30 } }]
  open('/')
  expect(await screen.findByRole('heading', { name: '學 8 個新單字' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /原因/ })).not.toBeInTheDocument()
})

test('after a full round the start page says that resting is fine', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 18, reviewsInRound: 18, roundFinished: true, reviewedToday: 40 } }]
  open('/')
  expect(await screen.findByRole('heading', { name: '今天的份做完了' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '再複習 18 個' })).toBeInTheDocument()
})

test('after finishing for the day, extra new words can be added', async () => {
  const finished = { ...summary, reviewsDue: 0, reviewsInRound: 0, introducedToday: 10, reviewedToday: 10 }
  replies['GET /api/summary'] = [{ status: 200, body: { ...finished, notIntroduced: 3 } }]
  replies['POST /api/extra-words'] = [{ status: 500, body: { detail: '伺服器出了問題。' } }, { status: 204 }]
  open('/')
  await userEvent.click(await screen.findByRole('button', { name: '再學 3 個新單字' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('伺服器出了問題。')
  await userEvent.click(screen.getByRole('button', { name: '再學 3 個新單字' }))
  expect(await screen.findByRole('button', { name: '看答案' })).toBeInTheDocument()
  expect(window.location.pathname).toBe('/study')
})

test('extra new words are not offered while there is work left', async () => {
  open('/')
  expect(await screen.findByRole('link', { name: '開始' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /再學/ })).not.toBeInTheDocument()
})

test('only the latest practices of the day are listed at first', async () => {
  const words = [word, { ...word, id: word.id + 1 }] as never[]
  for (const chosen of ['patterns', 'collocations', 'affixes']) keepPractice(chosen, answer(startPractice(words, 'word'), false))
  open('/')
  expect(await screen.findByRole('link', { name: /字首字根/ })).toBeVisible()
  expect(screen.getByRole('link', { name: /選搭配/ })).toBeVisible()
  expect(screen.queryByText('選介系詞')).not.toBeInTheDocument()
  await userEvent.click(screen.getByText('其他 1 個，不做也沒關係'))
  expect(await screen.findByText('選介系詞')).toBeVisible()
})

test('importing again shows what is there now and since when', async () => {
  replies['GET /api/audio'] = [{ status: 200, body: { tracks: [{ track: 1, hash: 'a' }] } }]
  replies['GET /api/imports'] = [
    { status: 200, body: { glossCount: 0, importedAt: null, unfinished: true } },
    { status: 200, body: { glossCount: 8, importedAt: '2026-03-10T04:00:00Z' } },
  ]
  replies['POST /api/imports/finished'] = [{ status: 204 }]
  replies['POST /api/imports'] = [{ status: 200, body: { wordCount: 1, readingCount: 0, affixCount: 0, guideCount: 0, sentenceCount: 2, patternCount: 3, collocationCount: 0, wordFormCount: 0, nearSynonymCount: 0, mixUpCount: 0, originCount: 5, usageNoteCount: 0, glossCount: 8 } }]
  open('/import')
  expect(await screen.findByText(/目前有/)).toHaveTextContent('1 個音檔')
  expect(screen.queryByText(/(天|）)匯入$/)).not.toBeInTheDocument()
  expect(screen.getByText(/上次傳到一半就停了/)).toBeInTheDocument()
  await userEvent.upload(screen.getByLabelText('單字檔和音檔'), new File(['{}'], 'glosses.json', { type: 'application/json' }))
  expect(await screen.findByText(/3 月 10 日（二）匯入$/)).toBeInTheDocument()
  expect(screen.queryByText(/上次傳到一半就停了/)).not.toBeInTheDocument()
  expect(requests.map(({ key }) => key)).toContain('POST /api/imports/finished')
  expect(screen.getByText(/目前有/)).toHaveTextContent('8 個常用字的意思')
  expect(screen.getByText('學習紀錄和設定都沒有變。')).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('傳好了：1 個單字、5 個練習用的句子和題目、單字的說明、8 個常用字的意思。')
  expect(screen.getByRole('heading', { name: '最近的單字檔加了什麼' })).toBeInTheDocument()
  expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts.at(-1)).toBe(screen.getByRole('region', { name: '上傳結果' }))
})

test('an import counts as done only after the server has written it down', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  onTestFinished(() => void vi.useRealTimers())
  replies['GET /api/audio'] = [{ status: 200, body: { tracks: [] } }]
  replies['POST /api/imports/finished'] = [{ status: 503, body: { detail: '暫時沒有回應。' } }]
  replies['POST /api/imports'] = [{ status: 200, body: { wordCount: 1, readingCount: 0, affixCount: 0, guideCount: 0, sentenceCount: 0, patternCount: 0, collocationCount: 0, wordFormCount: 0, nearSynonymCount: 0, mixUpCount: 0, originCount: 0, usageNoteCount: 0, glossCount: 0 } }]
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  open('/import')
  await user.upload(await screen.findByLabelText('單字檔和音檔'), new File(['{}'], 'words.json', { type: 'application/json' }))
  expect(await screen.findByText('先不要離開這個畫面')).toBeInTheDocument()
  await vi.advanceTimersByTimeAsync(5000)
  expect(await screen.findByRole('alert')).toHaveTextContent('請再選一次同一個檔案')
  expect(requests.filter(({ key }) => key === 'POST /api/imports/finished')).toHaveLength(3)
})

const imported = { status: 200, body: { wordCount: 1, readingCount: 0, affixCount: 0, guideCount: 0, sentenceCount: 0, patternCount: 0, collocationCount: 0, wordFormCount: 0, nearSynonymCount: 0, mixUpCount: 0, originCount: 0, usageNoteCount: 0, glossCount: 0, frequencyCount: 0 } }
const refused = { status: 503, body: { detail: '暫時沒有回應。' } }
const sent = { status: 204 }

test.each([
  { name: 'only the audio failed', files: ['a.json', '001.mp3'], words: [imported], audio: [refused, sent], afterFirst: 1, afterRetry: 1 },
  { name: 'both failed', files: ['a.json', '001.mp3'], words: [refused, imported], audio: [refused, sent], afterFirst: 0, afterRetry: 1 },
  { name: 'one of the word files failed', files: ['a.json', 'b.json'], words: [refused, imported], audio: [sent], afterFirst: 0, afterRetry: 1 },
  { name: 'the word file failed twice', files: ['a.json', '001.mp3'], words: [refused], audio: [refused, sent], afterFirst: 0, afterRetry: 0 },
])('an import is written down once every word file is sent: $name', async ({ files, words, audio, afterFirst, afterRetry }) => {
  replies['GET /api/audio'] = [{ status: 200, body: { tracks: [] } }]
  replies['POST /api/imports'] = [...words]
  replies['PUT /api/audio/1'] = [...audio]
  replies['POST /api/imports/finished'] = [sent]
  const timesWrittenDown = () => requests.filter(({ key }) => key === 'POST /api/imports/finished').length
  open('/import')
  await userEvent.upload(await screen.findByLabelText('單字檔和音檔'), files.map((name) => new File([name], name)))
  const again = await screen.findByRole('button', { name: '重試這些檔案' })
  expect(timesWrittenDown()).toBe(afterFirst)
  await userEvent.click(again)
  await vi.waitFor(() => expect(screen.queryByText('先不要離開這個畫面')).not.toBeInTheDocument())
  expect(timesWrittenDown()).toBe(afterRetry)
})

test('an import that could not be written down is written down when its audio is sent again', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  onTestFinished(() => void vi.useRealTimers())
  replies['GET /api/audio'] = [{ status: 200, body: { tracks: [] } }]
  replies['POST /api/imports'] = [imported]
  replies['PUT /api/audio/1'] = [refused, sent]
  replies['POST /api/imports/finished'] = [refused, refused, refused, sent]
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  open('/import')
  await user.upload(await screen.findByLabelText('單字檔和音檔'), ['a.json', '001.mp3'].map((name) => new File([name], name)))
  await vi.advanceTimersByTimeAsync(5000)
  await user.click(await screen.findByRole('button', { name: '重試這些檔案' }))
  await vi.waitFor(() => expect(requests.filter(({ key }) => key === 'POST /api/imports/finished')).toHaveLength(4))
})

test('a file with only usage notes is told apart from an empty import', async () => {
  replies['GET /api/audio'] = [{ status: 200, body: { tracks: [] } }]
  replies['POST /api/imports/finished'] = [{ status: 204 }]
  replies['POST /api/imports'] = [{ status: 200, body: { wordCount: 0, readingCount: 0, affixCount: 0, guideCount: 0, sentenceCount: 0, patternCount: 0, collocationCount: 0, wordFormCount: 0, nearSynonymCount: 0, mixUpCount: 0, originCount: 0, usageNoteCount: 3, glossCount: 0, frequencyCount: 0 } }]
  open('/import')
  await userEvent.upload(await screen.findByLabelText('單字檔和音檔'), new File(['{}'], 'notes.json', { type: 'application/json' }))
  expect(await screen.findByText(/傳好了：單字的說明。/)).toBeInTheDocument()
})

test('restoring a backup asks first, then replaces the progress', async () => {
  replies['GET /api/audio'] = [{ status: 200, body: { tracks: [] } }]
  replies['PUT /api/backup'] = [{ status: 409, body: { detail: '備份裡有 1 個單字還沒匯入。' } }, { status: 204 }]
  open('/import')
  const picker = await screen.findByLabelText('備份檔')
  await userEvent.upload(picker, new File(['{"sections":[]}'], 'words.json', { type: 'application/json' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('不是學習進度的備份檔')
  const backup = { version: 1, createdAt: '2026-03-09T04:00:00Z', newPerDay: 10, cards: [{ lastReviewedOn: '2026-03-08T00:00:00Z' }, { lastReviewedOn: null }] }
  await userEvent.upload(picker, new File([JSON.stringify(backup)], 'progress.json', { type: 'application/json' }))
  expect(await screen.findByText(/學過 1 個單字/)).toHaveTextContent('現在學過的 5 個單字會被取代')
  expect(requests.filter(({ key }) => key.startsWith('PUT'))).toEqual([])
  expect(screen.getByText(/會少 4 個學過的單字/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '還原' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('還沒匯入')
  await userEvent.click(screen.getByRole('button', { name: '還原' }))
  expect(await screen.findByText('已還原學習進度。')).toBeInTheDocument()
})

test.each([[0, null], [3, '有 3 篇短文還沒匯入，匯入後請再還原一次同一份備份。']])('a restore that misses %i readings says what to do', async (missingReadings, advice) => {
  replies['GET /api/audio'] = [{ status: 200, body: { tracks: [] } }]
  replies['PUT /api/backup'] = [{ status: 200, body: { missingReadings } }]
  open('/import')
  const backup = { version: 1, createdAt: '2026-03-09T04:00:00Z', newPerDay: 10, cards: [] }
  await userEvent.upload(await screen.findByLabelText('備份檔'), new File([JSON.stringify(backup)], 'progress.json', { type: 'application/json' }))
  await userEvent.click(await screen.findByRole('button', { name: '還原' }))
  expect((await screen.findByText(/^已還原學習進度。/)).textContent).toBe(`已還原學習進度。${advice ?? ''}`)
})

test('an expired session returns to sign in', async () => {
  replies['GET /api/queue'] = [{ status: 401, body: { detail: '登入已過期。' } }]
  open('/study')
  expect(await screen.findByLabelText('密碼')).toBeInTheDocument()
})

test('extra words left for later do not undo a finished day', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 0, reviewsInRound: 0, newInRound: 5, extraRound: true, introducedToday: 10, reviewedToday: 10 } }]
  open('/')
  expect(await screen.findByRole('heading', { name: '今天的份做完了' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '學加的 5 個新單字' })).toBeInTheDocument()
  replies['DELETE /api/extra-words'] = [{ status: 204 }]
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 0, reviewsInRound: 0, newInRound: 0, introducedToday: 10, reviewedToday: 10 } }]
  await userEvent.click(screen.getByRole('button', { name: '今天不加了' }))
  expect(await screen.findByRole('button', { name: '再學 5 個新單字' })).toBeInTheDocument()
})

test('what else can be done after the round is in one place', async () => {
  const done = (knownToday: number) => ({ status: 200, body: { ...summary, reviewsDue: 18, reviewsInRound: 18, roundFinished: true, introducedToday: 10, reviewedToday: 40, pagesToday: [12], learnedToday: 7, knownToday } })
  replies['GET /api/summary'] = [done(2)]
  open('/')
  const more = (await screen.findByRole('heading', { name: '還有時間的話' })).closest('section')!
  expect(await within(more).findByRole('link', { name: '再複習 18 個' })).toBeInTheDocument()
  expect(within(more).getByRole('button', { name: '再學 5 個新單字' })).toBeInTheDocument()
  expect(within(more).getByRole('link', { name: /新單字在書本第 12 頁/ })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: '一次挑出早就會的單字' })).not.toBeInTheDocument()
  cleanup()
  replies['GET /api/summary'] = [done(3)]
  open('/')
  expect(await screen.findByRole('link', { name: '一次挑出早就會的單字' })).toHaveAttribute('href', '/book/known')
})

test('extra words left halfway do not undo a finished day either', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 0, reviewsInRound: 0, newInRound: 2, toRecall: 3, extraRound: true, introducedToday: 13, reviewedToday: 10 } }]
  open('/')
  expect(await screen.findByRole('heading', { name: '今天的份做完了' })).toBeInTheDocument()
  expect(screen.getByText('多做的還剩 5 個，不做的之後會再問。')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '接著學' })).toHaveAttribute('href', '/study')
})

test('ratings that lead to the same day are not both offered', async () => {
  replies['GET /api/queue'][0].body = { items: [{ mode: 'review', word, section, next: { recalled: 1, easy: 1 } }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' ')
  expect(screen.getByRole('button', { name: /想起來了/ })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /很熟/ })).not.toBeInTheDocument()
})

test('the records also tell how the exam-like questions went', async () => {
  localStorage.setItem('use-results', JSON.stringify({ 'word-form': [true, false, true, true] }))
  replies['GET /api/history'] = [{ status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', learned: 2, reviewed: 0 }] } }]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [], oftenForgotten: [], lookalikes: [], sectionsLately: [], forgottenLately: [], recall: { reviewed: 0, remembered: 0 }, recallBefore: { reviewed: 0, remembered: 0 }, firmCount: 0, upcoming: [] } }]
  open('/calendar')
  await userEvent.click(await screen.findByRole('heading', { name: '各種練習的成績' }))
  expect(screen.getByRole('link', { name: /詞性：4 題對 3 題/ })).toHaveAttribute('href', '/practice/word-forms')
})

function row(title: string) {
  return screen.getByRole('heading', { name: title }).closest('summary')!
}

test('the calendar tells what was learned on a day', async () => {
  await pastDoubleTap()
  const days = [
    { date: '2026-02-27', learned: 4, known: 3, reviewed: 0 },
    { date: '2026-03-08', learned: 0, reviewed: 0, practiced: 34, read: 1 },
    { date: '2026-03-09', learned: 10, reviewed: 18 },
  ]
  replies['GET /api/history'] = [{ status: 200, body: { today: '2026-03-10', days } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [{ id: 1, title: 'First Rain', translation: '初雨', page: 1, extra: true, own: false, finished: true, finishedAt: '2026-03-08T12:00:00Z' }] } }]
  replies['GET /api/learned'] = [
    {
      status: 200,
      body: { today: '2026-03-10', days: [], lookalikes: [], oftenForgotten: [], recall: { reviewed: 40, remembered: 34 }, recallBefore: { reviewed: 0, remembered: 0 }, firmCount: 0, sectionsLately: [{ id: 3, affix: 're-', count: 6 }, { id: 5, affix: 'port', count: 2 }, { id: 8, affix: 're-', count: 3 }], forgottenLately: [{ ...word, status: 'learning', known: false, dueInDays: 7, times: 1 }] },
    },
  ]
  replies['GET /api/exam-results'] = [{ status: 200, body: { results: [{ id: 'latest', date: '2026-03-09', correct: 18, total: 20 }, { id: 'before', date: '2026-03-01', correct: 12, total: 20 }] } }]
  open('/')
  await userEvent.click(await screen.findByRole('link', { name: '紀錄' }))
  expect(await screen.findByRole('link', { name: /^小考成績.*20 題答對 18 題/ })).toBeInTheDocument()
  expect(await screen.findByRole('heading', { name: '2026 年 3 月' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '整本書 20 個單字，學過 5 個' })).toBeInTheDocument()
  expect(row('最近 30 天複習時記得')).toHaveTextContent('85%')
  await userEvent.hover(screen.getByRole('button', { name: '9 日，學了 10 個新單字，複習 18 個' }))
  expect(screen.getByText('昨天')).toBeInTheDocument()
  await userEvent.unhover(screen.getByRole('button', { name: '9 日，學了 10 個新單字，複習 18 個' }))
  expect(screen.queryByText('昨天')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '9 日，學了 10 個新單字，複習 18 個' }))
  expect(screen.getByRole('status')).toHaveTextContent('昨天學了 10 個新單字，複習 18 個。')
  await userEvent.click(screen.getByRole('button', { name: '8 日，練習 34 題，讀完 1 篇短文' }))
  expect(screen.getByRole('button', { name: '下個月' })).toBeDisabled()
  await userEvent.click(screen.getByRole('button', { name: '上個月' }))
  expect(screen.getByRole('status')).toHaveTextContent('2 月來了 1 天，學了 4 個新單字，另外挑出早就會的 3 個。')
  expect(screen.getByRole('button', { name: '上個月' })).toBeDisabled()
  await userEvent.click(row('最近 7 天學的字首字根'))
  expect(screen.getByRole('link', { name: /re-.*新學 9 個/ })).toHaveAttribute('href', '/book/3')
  replies['GET /api/words?q=refillable'] = [{ status: 200, body: { words: [], similar: false } }]
  await userEvent.click(row('最近 7 天忘過的單字'))
  await userEvent.click(screen.getByRole('button', { name: 'refillable' }))
  expect(await screen.findByRole('region', { name: '查「refillable」' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '關閉' }))
  await userEvent.click(screen.getByRole('link', { name: '練習這 1 個' }))
  expect(await screen.findByRole('link', { name: '離開，進度已保留' })).toHaveAttribute('href', '/calendar')
})

test('the calendar opens at the last month with records, so the first of a month is not empty', async () => {
  replies['GET /api/history'] = [{ status: 200, body: { today: '2027-01-01', days: [{ date: '2026-12-31', learned: 10, reviewed: 0 }] } }]
  open('/calendar')
  expect(await screen.findByRole('heading', { name: '2026 年 12 月' })).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('12 月來了 1 天，學了 10 個新單字。')
  await userEvent.click(screen.getByRole('button', { name: '下個月' }))
  expect(screen.getByRole('status')).toHaveTextContent('這個月還沒有紀錄。')
})

test('busy days are darker in the calendar, and what is remembered is drawn as bars one press away', async () => {
  const days = [
    { date: '2026-03-07', learned: 2, reviewed: 3 },
    { date: '2026-03-08', learned: 10, reviewed: 20 },
    { date: '2026-03-09', learned: 10, reviewed: 30, practiced: 5 },
  ]
  replies['GET /api/history'] = [{ status: 200, body: { today: '2026-03-10', days } }]
  replies['GET /api/learned'] = [
    { status: 200, body: { today: '2026-03-10', days: [], lookalikes: [], oftenForgotten: [], sectionsLately: [], forgottenLately: [], recall: { reviewed: 40, remembered: 34 }, recallBefore: { reviewed: 0, remembered: 0 }, firmCount: 12, firstWeek: { reviewed: 60, remembered: 51 }, upcoming: [] } },
  ]
  replies['GET /api/exam-results'] = [{ status: 200, body: { results: [{ id: 'latest', date: '2026-03-05', submittedAt: '2026-03-06T00:24:00Z', correct: 18, total: 20 }] } }]
  open('/calendar')
  expect(await screen.findByRole('button', { name: /^7 日，學了 2 個新單字，複習 3 個/ })).toHaveClass('bg-amount-1')
  expect(screen.getByRole('button', { name: /^8 日/ })).toHaveClass('bg-amount-2')
  expect(screen.getByRole('button', { name: /^9 日/ })).toHaveClass('bg-amount-4')
  expect(screen.getByText('來了 3 天')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /^小考成績，3 月 6 日.*20 題答對 18 題/ })).toHaveTextContent('18 / 20')
  expect(screen.queryByText('最早一週學的')).not.toBeInTheDocument()
  await userEvent.click(row('最近 30 天複習時記得'))
  expect(screen.getByText('最早一週學的')).toBeInTheDocument()
  const filled = [...document.querySelectorAll('progress')].map(({ value, max }) => `${value}/${max}`)
  expect(filled).toEqual(['85/100', '51/60'])
})

test('the records start with how much of the book is done, then the calendar, then the quiet rows', async () => {
  const noReviews = { reviewed: 0, remembered: 0 }
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, wordCount: 1900, learnedCount: 40, firmCount: 0, notIntroduced: 1860 } }]
  replies['GET /api/history'] = [{ status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', learned: 10, reviewed: 0 }] } }]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [], oftenForgotten: [], lookalikes: [], sectionsLately: [{ id: 3, affix: 're-', count: 6 }], forgottenLately: [], recall: noReviews, recallBefore: noReviews, firmCount: 0, upcoming: [] } }]
  open('/calendar')
  await screen.findByRole('heading', { name: '2026 年 3 月' })
  expect(screen.getAllByRole('heading').map(({ textContent }) => textContent)).toEqual(['學習紀錄', expect.stringContaining('學過 40 個'), '2026 年 3 月', '最近 7 天學的字首字根'])
})

test('before the first day the records only offer to start', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedCount: 0, firmCount: 0, notIntroduced: 20 } }]
  replies['GET /api/history'] = [{ status: 200, body: { today: '2026-03-10', days: [] } }]
  open('/calendar')
  expect(await screen.findByRole('link', { name: '開始學' })).toHaveAttribute('href', '/study')
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
})

function onPhone() {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(pointer: coarse)', addEventListener: vi.fn(), removeEventListener: vi.fn() }))
}

test('after the first days, the home screen and the backup wait inside the settings', async () => {
  onPhone()
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, activeDayCount: 90, backupOverdue: true } }]
  open('/')
  const settings = (await screen.findByRole('heading', { name: '字的大小與設定' })).closest('details')!
  expect(within(settings).getByText('放到手機主畫面')).toBeInTheDocument()
  expect(within(settings).getByRole('link', { name: /匯入與備份.*自己留一份學習進度/ })).toHaveAttribute('href', '/import')
  expect(screen.getAllByText(/放到手機主畫面|自己留一份學習進度|每天提醒$/)).toHaveLength(3)
})

test('a phone is told how to keep the site on its home screen until that is turned down', async () => {
  onPhone()
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, activeDayCount: 2 } }]
  open('/')
  expect(await screen.findByRole('heading', { name: '放到手機主畫面' })).toBeInTheDocument()
  expect(screen.getAllByText('放到手機主畫面')).toHaveLength(1)
  await userEvent.click(screen.getByRole('button', { name: '不用放到主畫面' }))
  expect(screen.queryByRole('heading', { name: '放到手機主畫面' })).not.toBeInTheDocument()
  expect(screen.getByText('放到手機主畫面')).toBeInTheDocument()
})

test('finishing the whole book is told on the start page', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedCount: 20, notIntroduced: 0 } }]
  open('/')
  expect(await screen.findByRole('heading', { name: '整本書學完了' })).toBeInTheDocument()
  expect(screen.getByText('2026 年 1 月 5 日開始，來了 40 天')).toBeInTheDocument()
})

test('the day the book is finished is kept, and comes first on that day', async () => {
  const finished = { date: summary.date, activeDays: 38, steadyReviews: 0 }
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedCount: 20, notIntroduced: 0, finished } }]
  open('/')
  const journey = await screen.findByText(/^2026 年 1 月 5 日開始，.*學完，來了 38 天/)
  expect(journey.closest('section')).toBe(document.querySelector('main section'))
})

test('signing out other devices asks first', async () => {
  replies['DELETE /api/sessions/others'] = [{ status: 204 }]
  open('/')
  await userEvent.click(await screen.findByRole('button', { name: '登出其他裝置' }))
  expect(requests.some(({ key }) => key.startsWith('DELETE'))).toBe(false)
  await userEvent.click(screen.getByRole('button', { name: '確定登出其他裝置' }))
  expect(await screen.findByText('其他裝置都已登出。')).toBeInTheDocument()
})

test('the days of the last two weeks do not drop because a new day began', async () => {
  const days = Array.from({ length: 15 }, (_, index) => ({ date: `2026-03-${10 + index}`, active: index !== 4 }))
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, days, streak: 10 } }]
  const bars = () => [...screen.getByRole('heading', { name: /^最近兩週來了/ }).closest('section')!.querySelectorAll('li')].map((bar) => bar.title)
  open('/')
  expect(await screen.findByRole('heading', { name: '最近兩週來了 13 天' })).toBeInTheDocument()
  expect(bars()).toEqual(days.slice(1).map(({ date }) => date))
  cleanup()
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, days: days.map((day, index) => ({ ...day, active: day.active && index < 14 })), streak: 9 } }]
  open('/')
  expect(await screen.findByRole('heading', { name: '最近兩週來了 13 天' })).toBeInTheDocument()
  expect(bars()).toEqual(days.slice(0, 14).map(({ date }) => date))
})

test('the finish dates of other settings can be compared', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, date: '2026-03-10', newPerDay: 10, reviewsPerRound: 40, notIntroduced: 300, daysToFinish: 40 } }]
  replies['GET /api/finish-options?daysPerWeek=7'] = [
    { status: 200, body: { newPerDay: [{ count: 5, days: 1095 }, { count: 10, days: 40 }, { count: 20, days: 35 }], reviewsPerRound: [{ count: 40, days: 40 }] } },
  ]
  replies['GET /api/finish-options?daysPerWeek=3'] = [{ status: 200, body: { newPerDay: [{ count: 10, days: 95 }], reviewsPerRound: [{ count: 40, days: 95 }] } }]
  open('/')
  await screen.findByText('調整每天的份、填考試日期')
  expect(requests.some(({ key }) => key.includes('finish-options'))).toBe(false)
  await userEvent.click(await screen.findByText('調整每天的份、填考試日期'))
  expect(await screen.findByRole('radio', { name: '5 個，三年以上學完，每天最多 13 分鐘' })).toBeInTheDocument()
  expect(screen.getByRole('radio', { name: '10 個，2026 年 4 月中旬學完，每天最多 15 分鐘' })).toBeChecked()
  expect(screen.getByRole('radio', { name: '20 個，2026 年 4 月中旬學完，早 1 個星期，每天最多 20 分鐘' })).toBeInTheDocument()
  expect([...document.querySelectorAll('[data-difference]')]).toHaveLength(2)
  expect(screen.getByText('+5')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('radio', { name: '一週來 3 天、都做完' }))
  expect(await screen.findByRole('radio', { name: /^10 個，2026 年 6 月中旬/ })).toBeInTheDocument()
})

test('new words held back by the reviews share one finish date and lead to more reviews', async () => {
  const alike = [5, 10, 15, 20, 30].map((count) => ({ count, days: 285 }))
  const byReviews = (days: number[], caughtUp: number[]) => [20, 30, 40, 50].map((count, index) => ({ count, days: days[index], daysToCatchUp: caughtUp[index] }))
  const chosen = (reviewsPerRound: number) => [{ status: 200, body: { ...summary, date: '2026-03-10', newPerDay: 10, reviewsPerRound, reviewsDue: 227, reviewsInRound: reviewsPerRound, notIntroduced: 600, daysToFinish: 285 } }]
  replies['GET /api/summary'] = chosen(20)
  replies['GET /api/finish-options?daysPerWeek=7'] = [{ status: 200, body: { newPerDay: alike, reviewsPerRound: byReviews([285, 194, 100, 93], [263, 22, 12, 8]) } }]
  replies['PUT /api/settings'] = [{ status: 204 }]
  open('/')
  await userEvent.click(await screen.findByText('調整每天的份、填考試日期'))
  expect(await screen.findByText('卡在複習：每天最多 20 個')).toBeInTheDocument()
  expect(screen.getAllByText('一樣')).toHaveLength(4)
  expect(screen.getByRole('radio', { name: /^20 個，.*累積的 9 個月後補完/ })).toBeChecked()
  expect(screen.getByRole('radio', { name: /^30 個，.*累積的 3 個星期後補完/ })).toBeInTheDocument()
  expect(screen.getByRole('radio', { name: /^50 個，.*累積的幾天就補完/ })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '複習改成 30 個，早 3 個月' }))
  expect(requests.find(({ key }) => key === 'PUT /api/settings')?.body).toEqual({ reviewsPerRound: 30 })
  cleanup()
  replies['GET /api/summary'] = chosen(40)
  replies['GET /api/finish-options?daysPerWeek=7'] = [{ status: 200, body: { newPerDay: alike.map((option) => ({ ...option, days: 2 })), reviewsPerRound: byReviews([2, 2, 2, 2], [0, 0, 0, 0]) } }]
  open('/')
  await userEvent.click(await screen.findByText('調整每天的份、填考試日期'))
  const newWords = within(await screen.findByRole('group', { name: '每天新單字' }))
  expect(await newWords.findAllByRole('radio', { name: /^\d+ 個，2026 年 3 月中旬學完/ })).toHaveLength(5)
  expect(screen.queryByText(/卡在複習|累積的/)).not.toBeInTheDocument()
})

test('a day to aim for shows how many words are learned before it', async () => {
  const body = { newPerDay: [{ count: 10, days: 40, learnedByTarget: 850 }, { count: 20, days: 20, learnedByTarget: 1898 }], reviewsPerRound: [{ count: 40, days: 40, learnedByTarget: 850 }] }
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, date: '2026-03-10', newPerDay: 10, reviewsPerRound: 40, notIntroduced: 300, daysToFinish: 40 } }]
  replies['GET /api/finish-options?daysPerWeek=7'] = [{ status: 200, body: { newPerDay: [{ count: 10, days: 40 }], reviewsPerRound: [{ count: 40, days: 40 }] } }]
  replies['GET /api/finish-options?daysPerWeek=7&target=2026-04-01'] = [{ status: 200, body }]
  replies['PUT /api/settings'] = [{ status: 204 }]
  open('/')
  await userEvent.click(await screen.findByText('調整每天的份、填考試日期'))
  fireEvent.change(await screen.findByLabelText('有考試或目標日期'), { target: { value: '2026-04-01' } })
  expect(await screen.findByRole('radio', { name: /^20 個，整本學完/ })).toBeInTheDocument()
  expect(screen.getAllByRole('radio', { name: /約 850 個/ })).toHaveLength(2)
  expect(screen.getByText(/^照現在的個數，4\/1 前大約學過 850 個，還差 .* 個。$/)).toBeInTheDocument()
  expect(screen.getByRole('radio', { name: '20 個，整本學完，多 1048 個，每天最多 20 分鐘' })).toBeInTheDocument()
  expect(screen.getAllByText(/改成 20 個/)).toHaveLength(1)
  expect(screen.getByText('每天最多約 20 分鐘，現在是 15 分鐘')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '每天新單字改成 20 個，就學得完整本' }))
  expect(requests.filter(({ key }) => key === 'PUT /api/settings').map(({ body }) => body)).toEqual([{ targetDate: '2026-04-01' }, { newPerDay: 20 }])
  cleanup()
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, date: '2026-03-10', newPerDay: 10, reviewsPerRound: 40, notIntroduced: 300, daysToFinish: 40, targetDate: '2026-04-01' } }]
  open('/')
  await userEvent.click(await screen.findByText('調整每天的份，看 4/1 前學不學得完'))
  expect(await screen.findByLabelText('有考試或目標日期')).toHaveValue('2026-04-01')
  expect(screen.getByText('2026 年 4 月 1 日')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '清除' }))
  expect(await screen.findByRole('radio', { name: /^10 個，2026 年 4 月中旬/ })).toBeInTheDocument()
})

test('someone who studied before an update is told once what is new', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, startedOn: '2026-10-01', learnedCount: 450 } }]
  open('/')
  expect(await screen.findByRole('heading', { name: '網站更新了' })).toBeInTheDocument()
  await userEvent.click(screen.getByText('網站更新了'))
  expect(screen.getByRole('heading', { name: '進度都還在，這次更新了：' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '同一個字的忘記次數，合起來算' })).toHaveAttribute('href', '/learned')
  await userEvent.click(screen.getByRole('button', { name: '收起更新通知' }))
  expect(screen.queryByRole('heading', { name: /網站更新了/ })).not.toBeInTheDocument()
  cleanup()
  open('/')
  await screen.findByText('調整每天的份、填考試日期')
  expect(screen.queryByRole('heading', { name: /網站更新了/ })).not.toBeInTheDocument()
})

test('someone who began after the update is not told about it', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, startedOn: '2099-01-01', learnedCount: 10 } }]
  open('/')
  await screen.findByText('調整每天的份、填考試日期')
  expect(screen.queryByRole('heading', { name: /網站更新了/ })).not.toBeInTheDocument()
})

test('recent words can be listened to from today once some were learned', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedCount: 12, weekLearned: 12 } }]
  open('/')
  expect(await screen.findByRole('link', { name: '用聽的複習最近學的' })).toHaveAttribute('href', '/listen/recent')
})

test('the comparison starts from how often someone really came', async () => {
  const body = { newPerDay: [{ count: 10, days: 70 }], reviewsPerRound: [{ count: 40, days: 70 }] }
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, notIntroduced: 300, activeLately: 34, latelyDays: 56 } }]
  replies['GET /api/finish-options?daysPerWeek=recent'] = [{ status: 200, body }]
  replies['GET /api/finish-options?daysPerWeek=6'] = [{ status: 200, body }]
  replies['PUT /api/settings'] = [{ status: 204 }]
  open('/')
  await userEvent.click(await screen.findByText('調整每天的份、填考試日期'))
  expect(await screen.findByRole('radio', { name: '照最近這樣（56 天來 34 天）' })).toBeChecked()
  expect(await screen.findAllByText('學完')).toHaveLength(2)
  await userEvent.click(screen.getByRole('radio', { name: '一週來 6 天、都做完' }))
  expect(requests.find(({ key }) => key === 'PUT /api/settings')?.body).toEqual({ daysPerWeek: 6 })
  expect(await screen.findAllByText('學完（一週來 6 天）')).toHaveLength(2)
  await userEvent.click(screen.getByRole('radio', { name: '照最近這樣（56 天來 34 天）' }))
  await waitFor(() => expect(requests.filter(({ key }) => key === 'PUT /api/settings').at(-1)?.body).toEqual({ daysPerWeek: 0 }))
})

test('the chosen amount and the heading write the same finish date the same way', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, notIntroduced: 300, daysToFinish: 40, daysToFinishAtPace: 70, activeLately: 34, latelyDays: 56 } }]
  replies['GET /api/finish-options?daysPerWeek=recent'] = [{ status: 200, body: { newPerDay: [{ count: 10, days: 70 }, { count: 5, days: 1095 }], reviewsPerRound: [{ count: 30, days: 70 }] } }]
  replies['GET /api/finish-options?daysPerWeek=7'] = [{ status: 200, body: { newPerDay: [{ count: 10, days: 40 }], reviewsPerRound: [{ count: 30, days: 40 }] } }]
  replies['PUT /api/settings'] = [{ status: 204 }]
  open('/')
  expect(await screen.findByText('2026 年 5 月前後')).toBeInTheDocument()
  await userEvent.click(screen.getByText('調整每天的份、填考試日期'))
  expect(await screen.findByRole('radio', { name: /^10 個，2026 年 5 月前後學完/ })).toBeChecked()
  expect(screen.getByRole('radio', { name: /^5 個，三年以上學完/ })).toBeInTheDocument()
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, notIntroduced: 300, daysToFinish: 40, daysToFinishAtPace: 70, activeLately: 34, latelyDays: 56, daysPerWeek: 7 } }]
  await userEvent.click(screen.getByRole('radio', { name: '每天都做完' }))
  expect(await screen.findByRole('radio', { name: /^10 個，2026 年 4 月中旬學完/ })).toBeChecked()
  expect(await screen.findByText('2026 年 4 月中旬', { selector: '.text-2xl' })).toBeInTheDocument()
})

test('an exam date kept on one device is shared with the others', async () => {
  localStorage.setItem('target-date', '2099-03-14')
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, notIntroduced: 300 } }]
  replies['PUT /api/settings'] = [{ status: 204 }]
  open('/')
  expect(await screen.findByText('調整每天的份，看 2099/3/14 前學不學得完')).toBeInTheDocument()
  await waitFor(() => expect(requests.find(({ key }) => key === 'PUT /api/settings')?.body).toEqual({ targetDate: '2099-03-14' }))
  await waitFor(() => expect(localStorage.getItem('target-date')).toBeNull())
})

test('more reviews are suggested once and the choices for them are open', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, newPerDay: 10, reviewsPerRound: 40, notIntroduced: 900, daysToFinish: 300, daysToFinishAtPace: 300, activeLately: 20, latelyDays: 20, daysSavedByReviews: 90 } }]
  replies['GET /api/finish-options?daysPerWeek=recent'] = [{ status: 200, body: { newPerDay: [{ count: 10, days: 300 }], reviewsPerRound: [{ count: 40, days: 300 }, { count: 50, days: 210 }] } }]
  replies['PUT /api/settings'] = [{ status: 204 }]
  open('/')
  await userEvent.click(await screen.findByText('每天多複習 10 個，可以早 3 個月學完'))
  await userEvent.click(await screen.findByRole('radio', { name: /^50 個，.*早 3 個月/ }))
  expect(requests.find(({ key }) => key === 'PUT /api/settings')?.body).toEqual({ reviewsPerRound: 50 })
  expect(screen.queryByText(/每天多複習 10 個/)).not.toBeInTheDocument()
  expect(screen.getByRole('group', { name: '每天最多複習' }).closest('details')).toHaveAttribute('open')
})

test('someone who mostly does part of a round is offered a smaller one', async () => {
  const hurried = { ...summary, newPerDay: 10, reviewsPerRound: 40, notIntroduced: 900, daysToFinish: 100, daysToFinishAtPace: 300, activeLately: 20, latelyDays: 20, unfinishedLately: 18 }
  replies['GET /api/summary'] = [{ status: 200, body: hurried }, { status: 200, body: { ...hurried, newPerDay: 5, reviewsPerRound: 20, unfinishedLately: 0 } }]
  replies['PUT /api/settings'] = [{ status: 204 }]
  open('/')
  await userEvent.click(await screen.findByText(/可以改輕鬆一點/))
  expect(screen.getByText(/每天大約 \d+ 分鐘/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '每天新單字改成 5 個、複習最多改成 20 個' }))
  await waitFor(() => expect(screen.queryByRole('button', { name: '每天新單字改成 5 個、複習最多改成 20 個' })).not.toBeInTheDocument())
  expect(requests.filter(({ key }) => key === 'PUT /api/settings').map(({ body }) => body)).toEqual([{ reviewsPerRound: 20 }, { newPerDay: 5 }])
})

test('amounts changed after finishing start tomorrow, once every answer is saved', async () => {
  const finished = { ...summary, reviewsDue: 0, reviewsInRound: 0, introducedToday: 10, reviewedToday: 10, dueTomorrow: 0, notIntroduced: 300, reviewsPerRound: 40, daysToFinish: 40 }
  replies['GET /api/summary'] = [{ status: 200, body: finished }, { status: 200, body: { ...finished, newPerDay: 15, newGoal: 15, roundFinished: true, changesTomorrow: true } }]
  replies['GET /api/finish-options?daysPerWeek=7'] = [{ status: 200, body: { newPerDay: [{ count: 10, days: 40 }, { count: 15, days: 27 }], reviewsPerRound: [{ count: 40, days: 40 }] } }]
  replies['PUT /api/settings'] = [{ status: 204 }]
  replies['PUT /api/words/7/reviews'] = [{ status: 204 }]
  open('/')
  await userEvent.click(await screen.findByText('調整每天的份、填考試日期'))
  expect(screen.queryByText('明天開始照新的個數')).not.toBeInTheDocument()
  localStorage.setItem('unsaved-study', JSON.stringify([{ id: 'a', path: '/words/7/reviews/b', method: 'PUT', body: { rating: 'recalled' } }]))
  await userEvent.click(await screen.findByRole('radio', { name: /^15 個/ }))
  expect(await screen.findByText('明天開始照新的個數')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '今天的份做完了' })).toBeInTheDocument()
  expect(screen.getByText('明天學 15 個新單字。')).toBeInTheDocument()
  expect(requests.map(({ key }) => key).filter((key) => key.startsWith('PUT'))).toEqual(['PUT /api/words/7/reviews/b', 'PUT /api/settings'])
})

test('fewer new words than chosen are explained after some were learned', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 0, reviewsInRound: 0, toRecall: 0, newInRound: 4, newGoal: 14, newPerDay: 15, introducedToday: 10, knownToday: 0, reviewedToday: 50, extraRound: false, roundFinished: false } }]
  open('/')
  expect(await screen.findByRole('button', { name: '4 新單字，看原因' })).toHaveTextContent('4新單字平常 15')
})

test('new words seen before are part of the new words of the day, not a third amount', async () => {
  const withNewWords = (change: object) => [{ status: 200, body: { ...summary, reviewsInRound: 33, newInRound: 8, toRecall: 2, ...change } }]
  const columnsOf = (heading: HTMLElement) => [...heading.nextElementSibling!.firstElementChild!.children].map(({ textContent }) => textContent)
  replies['GET /api/summary'] = withNewWords({})
  open('/')
  expect(columnsOf(await screen.findByRole('heading', { name: '複習 33 個，學 10 個新單字，其中 2 個看過' }))).toEqual(['33複習', '10新單字其中 2 個看過'])
  cleanup()
  replies['GET /api/summary'] = withNewWords({ newInRound: 1, newGoal: 3, newPerDay: 10, introducedToday: 0, reviewedToday: 0, knownToday: 0, carriedOverToday: 2 })
  open('/')
  await userEvent.click(await screen.findByRole('button', { name: '3 新單字，看原因' }))
  expect(screen.getByRole('button', { name: '3 新單字，看原因' })).toHaveTextContent('3新單字平常 10其中 2 個看過')
  expect(screen.getByText('複習比較多，今天一共學 3 個新單字，複習變少以後再加回 10 個。')).toBeInTheDocument()
  cleanup()
  replies['GET /api/summary'] = withNewWords({ newInRound: 0 })
  open('/')
  expect(columnsOf(await screen.findByRole('heading', { name: '複習 33 個，再想一次看過的新單字 2 個' }))).toEqual(['33複習', '2新單字看過，再想一次'])
})

test('a half finished round says how much of today is already done', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, introducedToday: 3, reviewedToday: 8, knownToday: 0, reviewsInRound: 32, newInRound: 8 } }]
  open('/')
  const done = await screen.findByRole('progressbar', { name: '今天的份' })
  expect(done).toHaveAttribute('aria-valuetext', '做了大約 19%')
  expect(done).toHaveAttribute('value', '11')
  expect(screen.queryByText(/^做完/)).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: /繼續/ })).toBeInTheDocument()
})

test('the first day shows no empty record of attendance', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, learnedCount: 0, activeDayCount: 0, streak: 0 } }]
  open('/')
  expect(await screen.findByRole('heading', { name: '全書進度' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: /最近兩週|連續/ })).not.toBeInTheDocument()
})

test('a finished day says it is time to rest', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 0, reviewsInRound: 0, toRecall: 0, newInRound: 0, introducedToday: 10, reviewedToday: 10, dueTomorrow: 12 } }]
  open('/')
  expect(await screen.findByText(/^明天複習 12 個。/)).toBeInTheDocument()
})

test('a reminder can skip the days without time', async () => {
  open('/')
  expect(await screen.findByRole('link', { name: '加進行事曆' })).toHaveAttribute('href', expect.stringMatching(/time=\d\d:[03]0$/))
  fireEvent.change(screen.getByLabelText('提醒我'), { target: { value: '21:30' } })
  await userEvent.click(screen.getByRole('checkbox', { name: '星期六' }))
  await userEvent.click(screen.getByRole('checkbox', { name: '星期日' }))
  expect(screen.getByRole('link', { name: '加進行事曆' })).toHaveAttribute('href', '/api/reminder.ics?time=21:30&days=MO,TU,WE,TH,FR')
  await userEvent.click(screen.getByRole('link', { name: '加進行事曆' }))
  expect(await screen.findByText(/每週一、二、三、四、五 21:30 就會提醒/)).toBeInTheDocument()
  expect(screen.getByText('每天提醒').closest('summary')).toHaveTextContent('每週一、二、三、四、五 21:30')
})

test('an import that stopped halfway is not taken for a finished one', async () => {
  localStorage.setItem('content-revision-seen', '2026-12-28T08:06:00Z')
  replies['GET /api/imports'] = [{ status: 200, body: { glossCount: 1, importedAt: '2100-01-01T00:00:00Z', unfinished: true } }]
  open('/')
  expect(await screen.findByRole('heading', { name: '單字檔還沒傳完' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '再傳一次' })).toHaveAttribute('href', '/import')
})

test('coming to import new content puts the import above the backup', async () => {
  const sections = () => screen.getAllByRole('heading', { level: 2 }).map(({ textContent }) => textContent)
  replies['GET /api/audio'] = [{ status: 200, body: { tracks: [] } }]
  replies['GET /api/imports'] = [{ status: 200, body: { glossCount: 1, importedAt: '2026-01-01T00:00:00Z' } }]
  open('/')
  await userEvent.click(await screen.findByRole('link', { name: '去匯入' }))
  expect(await screen.findByRole('button', { name: /^選擇檔案/ })).toHaveTextContent('.zip.json001.mp3')
  expect(sections()).toEqual(['匯入內容', '備份學習進度'])
  expect(screen.getByRole('button', { name: /^選擇檔案/ })).toHaveAttribute('data-variant', 'default')
  expect(screen.getByRole('link', { name: '下載備份' })).toHaveAttribute('data-variant', 'outline')
  cleanup()
  open('/import')
  expect(await screen.findByRole('button', { name: /^選擇檔案/ })).toHaveAttribute('data-variant', 'outline')
  expect(sections()).toEqual(['備份學習進度', '匯入內容'])
  expect(screen.getByRole('link', { name: '下載備份' })).toHaveAttribute('data-variant', 'default')
  await userEvent.click(screen.getByText('網站怪怪的時候'))
  expect(screen.getByRole('button', { name: '複製問題紀錄' })).toBeVisible()
})

test('newer book content is announced until it is imported or turned down', async () => {
  replies['GET /api/imports'] = [{ status: 200, body: { glossCount: 1, importedAt: '2026-01-01T00:00:00Z' } }]
  open('/')
  expect(await screen.findByRole('heading', { name: '單字檔有新內容' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '去匯入' })).toHaveAttribute('href', '/import')
  await userEvent.click(screen.getByRole('button', { name: '先不用' }))
  expect(screen.queryByRole('heading', { name: '單字檔有新內容' })).not.toBeInTheDocument()
  cleanup()
  open('/')
  await screen.findByRole('link', { name: '開始' })
  expect(screen.queryByRole('heading', { name: '單字檔有新內容' })).not.toBeInTheDocument()
})

test('someone starting out can pick out the words known already', async () => {
  const fresh = { ...summary, reviewsDue: 0, reviewsInRound: 0, newInRound: 10, learnedCount: 0, daysToFinish: 100, notIntroduced: 20 }
  replies['GET /api/summary'] = [{ status: 200, body: fresh }, { status: 200, body: { ...fresh, learnedCount: 6, knownCount: 4, expectsKnown: true } }]
  const { unmount } = open('/')
  expect(await screen.findByRole('link', { name: '挑出早就會的單字，不用再學' })).toHaveAttribute('href', '/book/known')
  unmount()
  localStorage.clear()
  open('/')
  expect(await screen.findByRole('heading', { name: '全書進度' })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: '挑出早就會的單字，不用再學' })).not.toBeInTheDocument()
})

test('before an exam the page of learned words opens the questions about use, and always lists the missed ones', async () => {
  await pastDoubleTap()
  localStorage.setItem('missed-uses', JSON.stringify([{ wordId: 7, clue: 'preposition', on: '2026-03-01' }]))
  const noReviews = { reviewed: 0, remembered: 0 }
  const forms = [{ ...word, status: 'learning', known: false, dueInDays: 7, wordForm: { text: 'A slow *change*.', translation: '緩慢的改變。', forms: [], explanation: '' } }]
  replies['GET /api/learned'] = [{ status: 200, body: { today: '2026-03-10', days: [{ date: '2026-03-09', words: forms }], oftenForgotten: [], lookalikes: [], wordForms: forms, recall: noReviews, recallBefore: noReviews, firmCount: 0, upcoming: [] } }]
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, targetDate: '2099-06-01' } }]
  open('/')
  await userEvent.click(await screen.findByRole('link', { name: '練習' }))
  expect(await screen.findByRole('link', { name: '再考這 1 個上次答錯的用法題' })).toBeVisible()
  expect(await screen.findByRole('link', { name: '選詞性，練習這 1 個' })).toBeVisible()
})

test('every main page leads to the import before there are any words', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, wordCount: 0, learnedCount: 0, notIntroduced: 0, reviewsDue: 0, reviewsInRound: 0, activeDayCount: 0 } }]
  replies['GET /api/history'] = [{ status: 200, body: { today: '2026-03-10', days: [] } }]
  for (const path of ['/', '/book', '/learned', '/calendar']) {
    open(path)
    expect(await screen.findByText('還沒有單字')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '匯入單字檔和音檔' })).toHaveAttribute('href', '/import')
    cleanup()
  }
})

test('the daily amounts and the text size show what is chosen now', async () => {
  replies['GET /api/finish-options?daysPerWeek=7'] = [{ status: 200, body: { newPerDay: [], reviewsPerRound: [] } }]
  open('/')
  expect((await screen.findByText('每天新單字')).closest('summary')).toHaveTextContent('10 個')
  expect(screen.getByText('每天最多複習').closest('summary')).toHaveTextContent('30 個')
  const sizes = within(screen.getByRole('radiogroup', { name: '字的大小' }))
  expect(sizes.getByRole('radio', { name: '一般' })).toBeChecked()
  await userEvent.click(sizes.getByRole('radio', { name: '最大' }))
  expect(sizes.getByRole('radio', { name: '最大' })).toBeChecked()
  expect(localStorage.getItem('text-size')).toBe('largest')
  await userEvent.click(sizes.getByRole('radio', { name: '一般' }))
})
