import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { startSession, type QueueItem } from '@/features/study/session'
import { keep, studyDay } from '@/lib/kept-today'
import { promptFor } from '@/lib/review-style'
import { section, word, summary, reviewed, replies, requests, open, pastDoubleTap, followAnimations } from './app-test-kit'

test('a word skipped as known is not counted as recalled', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, newInRound: 5, introducedToday: 3, knownToday: 1, reviewedToday: 1 } }]
  open('/')
  expect(await screen.findByRole('link', { name: '繼續' })).toBeInTheDocument()
  expect(screen.queryByText(/今天已經回想/)).not.toBeInTheDocument()
})

test('a new word that is already known skips the recall', async () => {
  replies['GET /api/queue'] = [{ status: 200, body: { items: [{ mode: 'learn', word, section, next: null }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 } }]
  replies['PUT /api/words/7/known'] = [{ status: 204 }]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard('3')
  expect(await screen.findByText('今天有 1 個早就會了。')).toBeInTheDocument()
  expect(requests.filter(({ key }) => key.startsWith('PUT /api/words/7/'))).toHaveLength(1)
})

test('words rated or known today leave the round saved for tomorrow', async () => {
  const [known, forgotten, left] = ['refit', 'refillable', 'replant'].map((headword, index) => ({ mode: index === 0 ? 'learn' : 'review', word: { ...word, id: 7 + index, headword }, section, next: null }) as QueueItem)
  const queue = { date: studyDay(), items: [known, forgotten, left], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }
  keep('tomorrow-round', startSession(queue), '2099-01-01')
  replies['GET /api/queue'] = [{ status: 200, body: queue }]
  replies['PUT /api/words/7/known'] = [{ status: 204 }]
  replies['PUT /api/words/8/reviews'] = [reviewed]
  open('/study')
  await screen.findByRole('heading', { name: 'refit' })
  await userEvent.keyboard('3')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' 1')
  await screen.findByRole('heading', { name: 'replant' })
  const saved = JSON.parse(localStorage.getItem('tomorrow-round')!)
  expect(saved.day).toBe('2099-01-01')
  expect(saved.value.pending.map((item: QueueItem) => item.word.headword)).toEqual(['replant'])
})

test('a new word that is already known tells that another takes its place', async () => {
  const spare = [{ mode: 'learn', word: { ...word, id: 8, headword: 'refit' }, section, next: null }]
  replies['GET /api/queue'] = [{ status: 200, body: { items: [{ mode: 'learn', word, section, next: null }], learnedToday: 0, recalledToday: 0, spare, knownToday: 0 } }]
  replies['PUT /api/words/7/known'] = [{ status: 204 }]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard('3')
  expect(await screen.findByRole('heading', { name: 'refit' })).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('refillable 記成早就會了，補一個新單字')
})

test('a new word can be postponed to the end of the book and taken back', async () => {
  const spare = [{ mode: 'learn', word: { ...word, id: 8, headword: 'refit' }, section, next: null }]
  replies['GET /api/queue'] = [{ status: 200, body: { items: [{ mode: 'learn', word, section, next: null }], learnedToday: 0, recalledToday: 0, spare, knownToday: 0 } }]
  replies['PUT /api/words/7/postponement'] = [{ status: 204 }]
  replies['DELETE /api/words/7/postponement'] = [{ status: 204 }]
  open('/study')
  await userEvent.click(await screen.findByRole('button', { name: '放到最後再學' }))
  expect(await screen.findByRole('heading', { name: 'refit' })).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('refillable 放到最後再學，補一個新單字')
  expect(screen.queryByRole('button', { name: '放到最後再學' })).not.toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '復原上一次評分' }))
  expect(await screen.findByRole('heading', { name: 'refillable' })).toBeInTheDocument()
  await waitFor(() => expect(requests.map(({ key }) => key)).toEqual(expect.arrayContaining(['PUT /api/words/7/postponement', 'DELETE /api/words/7/postponement'])))
})

test('the meaning of a new word comes before its parts when the buttons would cover it', async () => {
  replies['GET /api/queue'] = [{ status: 200, body: { items: [{ mode: 'learn', word, section, next: null }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 } }]
  const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(30)
  const place = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return new DOMRect(0, this.tagName === 'FOOTER' ? 500 : 520, 300, 30)
  })
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  const meanings = screen.getAllByText(word.senses[0].meaning)
  expect(meanings).toHaveLength(1)
  expect(meanings[0].compareDocumentPosition(screen.getByText(word.parts![0].meaning)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  height.mockRestore()
  place.mockRestore()
})

test('a word given up for today at the very end says when it returns', async () => {
  const item = { mode: 'review', word, section, missedToday: 2, next: { recalled: 3, easy: 9 } }
  replies['GET /api/queue'] = [{ status: 200, body: { items: [item], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 } }]
  replies['PUT /api/words/7/reviews'] = [reviewed]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' 1')
  expect(await screen.findByRole('heading', { name: /做完了/ })).toBeInTheDocument()
  expect(screen.getByText(/明天會再問一次/)).toHaveTextContent('refillable 明天會再問一次。')
})

test('a group whose last word was learned today can be opened when done', async () => {
  replies['GET /api/queue'] = [{ status: 200, body: { items: [{ mode: 'review', word, section, missedToday: 0, next: { recalled: 3, easy: 9 } }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 } }]
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, sectionsFinished: ['re-', 'gone-'] } }]
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [{ ...section, affix: 're-', id: 8, wordCount: 4, learnedCount: 1, firmCount: 0 }, { ...section, affix: 're-', wordCount: 1, learnedCount: 1, firmCount: 0 }] } }]
  replies['PUT /api/words/7/reviews'] = [reviewed]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' 2')
  expect(await screen.findByRole('link', { name: 're-' })).toHaveAttribute('href', `/book/${section.id}`)
  expect(screen.getByText('gone-')).toBeInTheDocument()
})

test('the first card says that words can be tapped, until one has been', async () => {
  const items = [{ mode: 'learn', word, section, next: null, introduction: { translation: '再，重新', wordCount: 4 } }]
  replies['GET /api/queue'] = [{ status: 200, body: { items, learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 } }]
  const page = open('/study')
  expect(await screen.findByText('點一個字，看它的意思')).toBeInTheDocument()
  await userEvent.click(screen.getAllByText('pen')[0])
  expect(screen.getByRole('region', { name: '查「pen」' })).toHaveTextContent('筆')
  page.unmount()
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  expect(screen.queryByText('點一個字，看它的意思')).not.toBeInTheDocument()
})

test('the first new word of a prefix introduces the prefix', async () => {
  const introduction = { translation: '再，重新', wordCount: 4 }
  const items = [
    { mode: 'learn', word, section, next: null, introduction },
    { mode: 'learn', word: { ...word, id: 8, headword: 'refit' }, section, next: null, introduction: null },
  ]
  replies['GET /api/queue'] = [{ status: 200, body: { items, learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 } }]
  replies['PUT /api/words/7/card'] = [{ status: 204 }]
  open('/study')
  expect(await screen.findByText('新字首')).toBeInTheDocument()
  expect(screen.getByText('再，重新')).toBeInTheDocument()
  await userEvent.keyboard(' ')
  expect(await screen.findByRole('heading', { name: 'refit' })).toBeInTheDocument()
  expect(screen.queryByText('新字首')).not.toBeInTheDocument()
})

test('how the parts lead to the meaning is told with the answer', async () => {
  const origin = '再裝滿一次，所以是可補充的。'
  replies['GET /api/queue'] = [{ status: 200, body: { items: [{ mode: 'review', word: { ...word, origin }, section, missedToday: 0, next: { recalled: 3, easy: 9 } }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 } }]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  expect(screen.queryByText(origin)).not.toBeInTheDocument()
  await userEvent.keyboard(' ')
  expect(screen.getByText(origin)).toBeInTheDocument()
})

test('the answer stays hidden until asked for', async () => {
  open('/study')
  expect(await screen.findByRole('heading', { name: 'refillable' })).toBeInTheDocument()
  expect(screen.queryByText('可重新裝填的')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /忘了/ })).not.toBeInTheDocument()
  await userEvent.keyboard(' ')
  expect(screen.getByText('可重新裝填的')).toBeInTheDocument()
  expect(screen.getByRole('list', { name: '構詞' })).toHaveTextContent('reagainfillable')
})

test('the answer takes the focus once it is shown, and the keys still rate it', async () => {
  replies['GET /api/queue'] = [{ status: 200, body: { items: [{ mode: 'review', word, section, next: { recalled: 3, easy: 9 } }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 } }]
  replies['PUT /api/words/7/reviews'] = [reviewed]
  open('/study')
  expect(await screen.findByRole('heading', { name: 'refillable' })).toHaveFocus()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '看答案' }))
  expect(screen.getByRole('group', { name: new RegExp(word.senses[0].meaning) })).toHaveFocus()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  await userEvent.keyboard('2')
  expect(await screen.findByRole('heading', { name: /做完了/ })).toHaveFocus()
})

test('the word travels to its answer in one short motion, seen from the top', async () => {
  const animate = followAnimations(false)
  open('/study')
  await screen.findByRole('button', { name: /看答案/ })
  vi.mocked(window.scrollTo).mockClear()
  await userEvent.keyboard(' ')
  expect(await screen.findByText('可重新裝填的')).toBeInTheDocument()
  expect(window.scrollTo).toHaveBeenCalledWith(0, 0)
  expect(animate.mock.contexts).toContain(screen.getByRole('heading', { name: 'refillable' }))
  expect(Math.max(...animate.mock.calls.map(([, { duration }]) => Number(duration)))).toBeLessThanOrEqual(250)
})

test('the answer opens at once for someone who prefers less motion', async () => {
  const animate = followAnimations(true)
  open('/study')
  await screen.findByRole('button', { name: /看答案/ })
  await userEvent.keyboard(' ')
  expect(await screen.findByText('可重新裝填的')).toBeInTheDocument()
  expect(animate).not.toHaveBeenCalled()
})

test('the last forgotten word is hidden again and its next rating is a new one', async () => {
  replies['PUT /api/words/7/reviews'] = [{ status: 200, body: { dueOn: '2026-03-10', next: { recalled: 1, easy: 4 } } }]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' 1')
  expect(await screen.findByRole('button', { name: '看答案' })).toBeInTheDocument()
  await userEvent.keyboard(' 2')
  expect(await screen.findByText('今天想起 1 個單字。')).toBeInTheDocument()
  const saves = requests.filter(({ key }) => key.startsWith('PUT'))
  expect(saves).toHaveLength(2)
  expect(saves[0].key).not.toBe(saves[1].key)
})

test('undoing a rating brings the word back with its answer and saves a new rating', async () => {
  replies['PUT /api/words/7/reviews'] = [reviewed]
  replies['DELETE /api/words/7/reviews'] = [{ status: 204 }]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  expect(screen.queryByRole('button', { name: '復原上一次評分' })).not.toBeInTheDocument()
  await userEvent.keyboard(' 3')
  await userEvent.click(await screen.findByRole('button', { name: '復原上一次評分' }))
  expect(await screen.findByText('可重新裝填的')).toBeInTheDocument()
  expect(screen.queryByText('新單字')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '復原上一次評分' })).not.toBeInTheDocument()
  await userEvent.keyboard('2')
  expect(await screen.findByText('今天想起 1 個單字。')).toBeInTheDocument()
  const [first, second] = requests.filter(({ key }) => key.startsWith('PUT'))
  const undone = requests.filter(({ key }) => key.startsWith('DELETE'))
  expect(undone[0].key.replace('DELETE', 'PUT')).toBe(first.key)
  expect(second.key).not.toBe(first.key)
})

test('the last words can be learned at once, even with reviews waiting', async () => {
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 70, reviewsInRound: 40, reviewsPerRound: 40, roundFinished: true, newInRound: 0, toRecall: 0, reviewedToday: 40, notIntroduced: 26 } }]
  replies['POST /api/extra-words'] = [{ status: 204 }]
  open('/')
  expect(await screen.findByText(/其他的之後幾天會輪到/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '把剩下的 26 個學完' }))
  expect(await screen.findByRole('button', { name: '看答案' })).toBeInTheDocument()
  expect(requests.find(({ key }) => key === 'POST /api/extra-words')?.body).toEqual({ count: 26 })
})

function reopenFinishedRound(finished: Partial<typeof summary>) {
  localStorage.setItem('study-round', JSON.stringify({ day: studyDay(), value: { pending: [], spare: [], learned: 4, recalled: 41, known: 0 } }))
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsInRound: 0, reviewsDue: 0, newInRound: 0, toRecall: 0, ...finished } }]
  open('/study')
}

test('a finished round opens at the top with its counts and one way on', async () => {
  reopenFinishedRound({})
  const title = await screen.findByRole('heading', { name: '今天的份做完了' })
  expect(title).toHaveFocus()
  expect(window.scrollTo).toHaveBeenCalledWith(0, 0)
  expect(screen.getByText('想起來').parentElement).toHaveTextContent('41想起來')
  expect(screen.getByText('其中新單字').parentElement).toHaveTextContent('4其中新單字')
  expect(await screen.findByRole('progressbar', { name: '全書進度' })).toBeInTheDocument()
  expect(within(screen.getByRole('contentinfo')).getAllByRole('link').map((link) => link.textContent)).toEqual(['回到今天'])
  expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: '還有時間的話' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /再學/ })).not.toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('link', { name: '回到今天' }))
  expect(await screen.findByText('明天複習 2 個。')).toBeInTheDocument()
})

const portion = (name: string) => screen.getByText(name).closest('div')

test('a finished round shows what today added to the whole book', async () => {
  reopenFinishedRound({ learnedCount: 15, firmCount: 6, learnedToday: 4, firmChange: 2, taughtToday: 5 })
  expect(await screen.findByRole('progressbar', { name: '全書進度' })).toHaveAttribute('aria-valuenow', '15')
  expect(portion('記牢')).toHaveTextContent('記牢6今天 +2')
  expect(portion('還在複習')).toHaveTextContent(/^還在複習9$/)
  expect(portion('還沒學')).toHaveTextContent('還沒學5今天 −5')
})

test('a finished round says when the book will be finished, unless that is too far to say', async () => {
  reopenFinishedRound({ date: '2026-03-10', daysToFinish: 40, daysToFinishAtPace: 70 })
  expect(await screen.findByText(/^照最近的步調，預計/)).toHaveTextContent('照最近的步調，預計 2026 年 5 月前後學完')
  cleanup()
  reopenFinishedRound({ date: '2026-03-10', daysToFinish: 40, daysToFinishAtPace: 1095 })
  expect(await screen.findByText(/^每天都做完的話，預計/)).toHaveTextContent('每天都做完的話，預計 2026 年 4 月中旬學完')
  cleanup()
  reopenFinishedRound({ date: '2026-03-10', daysToFinish: 1095, daysToFinishAtPace: 1095 })
  await screen.findByRole('progressbar', { name: '全書進度' })
  expect(screen.queryByText(/預計/)).not.toBeInTheDocument()
})

test('a day of reviews only shows the words that became firm, or nothing when as many slipped back', async () => {
  reopenFinishedRound({ learnedCount: 15, firmCount: 6, learnedToday: 0, firmChange: 1, taughtToday: 0 })
  await screen.findByRole('progressbar', { name: '全書進度' })
  expect(screen.getAllByText(/^今天 [+−]/).map(({ textContent }) => textContent)).toEqual(['今天 +1'])
  expect(portion('記牢')).toHaveTextContent('今天 +1')
  cleanup()
  reopenFinishedRound({ learnedCount: 15, firmCount: 6, learnedToday: 0, firmChange: -1, taughtToday: 0 })
  await screen.findByRole('progressbar', { name: '全書進度' })
  expect(screen.queryByText(/^今天 [+−]/)).not.toBeInTheDocument()
})

test('finishing the whole book shows how many words it had', async () => {
  reopenFinishedRound({ wordCount: 1200, learnedCount: 1200, notIntroduced: 0, finished: { date: '2026-03-10', activeDays: 40, steadyReviews: 12 } })
  expect(await screen.findByRole('heading', { name: '整本書學完了' })).toBeInTheDocument()
  expect(screen.getByText('全書單字').parentElement).toHaveTextContent('1,200')
  expect(screen.getByText('今天學了 4 個新單字，想起 41 個單字。')).toBeInTheDocument()
  expect(await screen.findByText(/來了 40 天/)).toBeInTheDocument()
  expect(screen.getByRole('progressbar', { name: '記牢的單字' })).toHaveAttribute('aria-valuenow', '12')
  expect(screen.queryByText('還沒學')).not.toBeInTheDocument()
})

test('a double tap does not rate a word before its answer is seen', async () => {
  replies['PUT /api/words/7/reviews'] = [reviewed]
  open('/study')
  const show = await screen.findByRole('button', { name: '看答案' })
  await new Promise((resolve) => setTimeout(resolve, 450))
  await userEvent.click(show)
  await userEvent.click(screen.getByRole('button', { name: /想起來了/ }))
  expect(requests.filter(({ key }) => key.startsWith('PUT'))).toHaveLength(0)
  await new Promise((resolve) => setTimeout(resolve, 450))
  await userEvent.click(screen.getByRole('button', { name: /想起來了/ }))
  expect(await screen.findByText('今天想起 1 個單字。')).toBeInTheDocument()
})

test('a forgotten word shows when it returns once the server has answered', async () => {
  replies['PUT /api/words/7/reviews'] = [{ status: 200, body: { dueOn: '2026-03-10', next: { recalled: 1, easy: 4 } } }]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' ')
  expect(screen.getByRole('button', { name: /很熟/ })).toHaveTextContent('9 天後')
  await userEvent.keyboard('1')
  await screen.findByRole('button', { name: '看答案' })
  await userEvent.keyboard(' ')
  expect(await screen.findByText('4 天後')).toBeInTheDocument()
})

test('the pronunciation plays with the answer once auto play is turned on', async () => {
  const play = vi.fn(async () => {
    throw new DOMException('needs a tap first', 'NotAllowedError')
  })
  vi.stubGlobal(
    'Audio',
    class {
      src = ''
      pause() {}
      play = play
    },
  )
  vi.stubGlobal(
    'OfflineAudioContext',
    class {
      decodeAudioData = async () => ({ numberOfChannels: 1, length: 30, sampleRate: 10, getChannelData: () => new Float32Array(30) })
    },
  )
  URL.createObjectURL = () => 'blob:clip'
  URL.revokeObjectURL = vi.fn()
  replies['GET /api/audio/1'] = [{ status: 200, body: 'ID3' }]
  const spoken = { ...word, audio: { start: 1.5, end: 2.5 } }
  replies['GET /api/queue'][0].body = { items: [{ mode: 'review', word: spoken, section, next: { recalled: 3, easy: 9 } }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }
  open('/')
  await userEvent.click(await screen.findByRole('switch', { name: '新單字和看答案時，自動念發音' }))
  await userEvent.click(screen.getByRole('link', { name: '開始' }))
  await screen.findByRole('heading', { name: 'refillable' })
  expect(play).not.toHaveBeenCalled()
  await userEvent.keyboard(' ')
  await vi.waitFor(() => expect(play).toHaveBeenCalledOnce())
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(screen.queryByText('這段發音播不出來，請再按一次。')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '播放發音' }))
  expect(await screen.findByText('這段發音播不出來，請再按一次。')).toBeInTheDocument()
})

test('playing a word for the first time offers to play the next ones by itself', async () => {
  vi.stubGlobal(
    'Audio',
    class {
      src = ''
      addEventListener() {}
      pause() {}
      play = () => Promise.resolve()
    },
  )
  const spoken = { ...word, audio: { start: 1.5, end: 2.5 } }
  replies['GET /api/queue'][0].body = { items: [{ mode: 'learn', word: spoken, section, next: null }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }
  open('/study')
  await userEvent.click(await screen.findByRole('button', { name: '播放發音' }))
  await userEvent.click(screen.getByRole('switch', { name: '新單字和看答案時，自動念發音' }))
  expect(localStorage.getItem('auto-play-pronunciation')).toBe('on')
  cleanup()
  open('/study')
  await userEvent.click(await screen.findByRole('button', { name: '播放發音' }))
  expect(screen.queryByRole('switch', { name: '新單字和看答案時，自動念發音' })).not.toBeInTheDocument()
})

test('coming back after a while shows the round as it is on the server', async () => {
  const visibility = vi.spyOn(document, 'visibilityState', 'get')
  const switchTo = (state: DocumentVisibilityState) => {
    visibility.mockReturnValue(state)
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
  }
  vi.useFakeTimers({ toFake: ['Date'] })
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  replies['GET /api/queue'][0].body = { items: [{ mode: 'review', word: { ...word, id: 8, headword: 'replayable' }, section, next: { recalled: 3, easy: 9 } }], learnedToday: 0, recalledToday: 1, spare: [], knownToday: 0 }
  switchTo('hidden')
  vi.setSystemTime(Date.now() + 60_000)
  switchTo('visible')
  expect(screen.getByRole('heading', { name: 'refillable' })).toBeInTheDocument()
  switchTo('hidden')
  vi.setSystemTime(Date.now() + 11 * 60_000)
  switchTo('visible')
  expect(await screen.findByRole('heading', { name: 'replayable' })).toBeInTheDocument()
  visibility.mockRestore()
  vi.useRealTimers()
})

test('a round that runs past four in the morning counts only what was done since', async () => {
  vi.useFakeTimers({ now: new Date(2026, 2, 10, 3, 55), toFake: ['Date'] })
  const items = [7, 8, 9].map((id) => ({ mode: 'review', word: { ...word, id, headword: `word${id}` }, section, next: { recalled: 3, easy: 9 } }))
  replies['GET /api/queue'][0].body = { items, learnedToday: 5, recalledToday: 11, spare: [], knownToday: 0 }
  for (const { word: { id } } of items) replies[`PUT /api/words/${id}/reviews`] = [reviewed]
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 3, reviewsInRound: 3, newInRound: 5, reviewedToday: 2 } }]
  open('/study')
  await screen.findByRole('heading', { name: 'word7' })
  await userEvent.keyboard(' 2')
  vi.setSystemTime(new Date(2026, 2, 10, 4, 1))
  await userEvent.keyboard(' 2')
  expect(screen.getByText('還剩 1 個')).toBeInTheDocument()
  await userEvent.keyboard(' 2')
  expect(await screen.findByText('今天想起 2 個單字。')).toBeInTheDocument()
  expect(await screen.findByText('過了凌晨 4 點，算新的一天。新的一輪睡醒再做就好。')).toBeInTheDocument()
  expect(screen.queryByText(/今天最該複習的都做完了/)).not.toBeInTheDocument()
  vi.useRealTimers()
})

test('words seen the day before count as new ones of today, as they do in the book', async () => {
  replies['GET /api/queue'][0].body = { items: [{ mode: 'review', word, section, next: { recalled: 3, easy: 9 }, seen: 'earlier' }], learnedToday: 3, metBeforeToday: 6, recalledToday: 10, spare: [], knownToday: 0 }
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, reviewsDue: 0, reviewsInRound: 0, newInRound: 0, introducedToday: 3, reviewedToday: 11, carriedOverToday: 7, taughtToday: 10 } }]
  replies['PUT /api/words/7/reviews'] = [reviewed]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' 2')
  expect(screen.getByText('其中新單字').parentElement).toHaveTextContent('10其中新單字')
  expect((await screen.findByText('還沒學')).closest('div')).toHaveTextContent('今天 −10')
})

test('a review asked by sound can show the word instead', async () => {
  localStorage.setItem('review-with-sentences', 'mixed')
  const soundId = [1, 2, 3].find((id) => promptFor({ word: { id, audio: {} }, next: { recalled: 9 } }, 'mixed') === 'sound')!
  const item = { mode: 'review', word: { ...word, id: soundId, audio: { start: 0, end: 1 } }, section, next: { recalled: 9, easy: 20 } }
  replies['GET /api/queue'][0].body = { items: [item], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }
  open('/study')
  await screen.findByText('聽到的是哪個字？什麼意思？')
  expect(screen.queryByRole('heading', { name: 'refillable' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '今天不方便聽，改看單字' }))
  expect(screen.getByRole('heading', { name: 'refillable' })).toBeInTheDocument()
  expect(screen.getByText('是什麼意思？')).toBeInTheDocument()
  cleanup()
  open('/study')
  expect(await screen.findByRole('heading', { name: 'refillable' })).toBeInTheDocument()
})

test('the first word asked by sound each day waits for a tap, and later ones play by themselves', async () => {
  const soundIds = [1, 2, 3, 4].filter((id) => promptFor({ word: { id, audio: {} }, next: { recalled: 9 } }, 'mixed') === 'sound')
  const items = soundIds.map((id) => ({ mode: 'review', word: { ...word, id, audio: { start: 0, end: 1 } }, section, next: { recalled: 9, easy: 20 } }))
  replies['GET /api/queue'][0].body = { items, learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }
  open('/study')
  await userEvent.click(await screen.findByRole('button', { name: '聽發音' }))
  expect(screen.getByRole('button', { name: '再聽一次' })).toBeInTheDocument()
  await userEvent.keyboard(' 2')
  expect(await screen.findByRole('button', { name: '再聽一次' })).toBeInTheDocument()
})

test('a forgotten word says when it is asked again', async () => {
  const asked = (id: number, headword: string) => ({ mode: 'review', word: { ...word, id, headword }, section, next: { recalled: 3, easy: 9 } })
  replies['GET /api/queue'][0].body = { items: [asked(7, 'refillable'), asked(8, 'replayable')], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }
  replies['PUT /api/words/7/reviews'] = [reviewed]
  open('/study')
  expect(await screen.findByText('是什麼意思？')).toBeInTheDocument()
  await userEvent.keyboard(' ')
  expect(screen.queryByText('是什麼意思？')).not.toBeInTheDocument()
  await userEvent.keyboard('1')
  expect(await screen.findByRole('heading', { name: 'replayable' })).toBeInTheDocument()
  expect(screen.getByText(/等一下會再問一次/)).toHaveTextContent('refillable 等一下會再問一次。')
  await waitFor(() => expect(requests.some(({ key }) => key.startsWith('PUT /api/words/7/reviews'))).toBe(true))
})

test('a word lists the others that share its root', async () => {
  replies['GET /api/words/7/families'] = [
    { status: 200, body: { families: [{ form: 'fill', kind: 'root', meaning: 'fill', translation: '填滿', words: [{ id: 21, headword: 'refill', meaning: '補充', learned: true }] }], lookalikes: [{ id: 22, headword: 'refutable', meaning: '可反駁的', learned: false }], paired: [] } },
  ]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' ')
  await userEvent.click(screen.getByText('同字根、容易搞混的單字'))
  expect(await screen.findByRole('button', { name: /refutable/ })).toBeInTheDocument()
  expect((await screen.findByText('refill')).closest('li')).toHaveTextContent('refill補充學過')
  expect(screen.getByText('填滿').closest('h2')).toHaveTextContent('fillfill填滿')
})

test('words that share only the reading of the book are listed under that reading', async () => {
  const parts = [{ form: 'fill', kind: 'root', meaning: 'fill', translation: '其實是「湖」' }]
  replies['GET /api/queue'][0].body = { items: [{ mode: 'review', word: { ...word, parts, origin: '書上把 fill 拆成「填滿」，這裡其實是「湖」：住在湖邊的。' }, section, next: { recalled: 3, easy: 9 } }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }
  replies['GET /api/words/7/families'] = [
    { status: 200, body: { families: [{ form: 'fill', kind: 'root', meaning: 'fill', translation: '其實是「湖」', words: [{ id: 21, headword: 'refill', meaning: '補充', learned: true }] }], lookalikes: [], paired: [] } },
  ]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' ')
  await userEvent.click(screen.getByText('同字根、容易搞混的單字'))
  const heading = (await screen.findByText('refill')).closest('section')?.querySelector('h2')
  expect(heading).toHaveTextContent('fillfill 填滿')
  expect(heading).not.toHaveTextContent('湖')
})

test('an answer shows one sentence and samples the others, and folds a long list of related words', async () => {
  const sentence = (text: string) => ({ text, translation: `${text}的中文`, focus: ['refillable'], audio: null })
  const related = ['refill', 'refiller', 'filling', 'filled', 'filler'].map((term) => ({ relation: 'derivative', term, partOfSpeech: '名', meaning: `${term} 的意思` }))
  const parts = [{ form: 'fill', kind: 'root', meaning: 'fill', translation: '填滿' }, { form: 'able', kind: 'suffix', meaning: '形容詞字尾' }]
  const examples = [sentence('My pen is refillable.'), sentence('The shop on the corner sells refillable pens.')]
  replies['GET /api/queue'][0].body = { items: [{ mode: 'review', word: { ...word, examples, related, parts, origin: '能再填滿的。' }, section, next: { recalled: 3, easy: 9 } }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  expect(screen.queryByText('能再填滿的。')).not.toBeInTheDocument()
  await userEvent.keyboard(' ')
  expect(screen.getByText('能再填滿的。')).toBeInTheDocument()
  expect(screen.getByText(`${examples[0].text}的中文`)).toBeInTheDocument()
  expect(screen.getAllByText(`${examples[1].text}的中文`)).toHaveLength(1)
  const others = screen.getByText('還有 1 句').closest('summary')!
  expect(others).toHaveTextContent(`還有 1 句${examples[1].text}的中文`)
  await userEvent.click(others)
  expect(screen.getAllByText(`${examples[1].text}的中文`)).toHaveLength(2)
  expect(screen.queryByRole('button', { name: 'filled' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '再看 2 個' }))
  expect(screen.getByRole('button', { name: 'filled' }).parentElement).toHaveTextContent('filled名filled 的意思')
  expect(screen.getByText('同字根、容易搞混的單字').closest('summary')).toHaveTextContent('同字根、容易搞混的單字fill')
})

test('a word can be put together with another one that gets mixed up', async () => {
  const none = { families: [], lookalikes: [], paired: [] }
  replies['GET /api/words/7/families'] = [
    { status: 200, body: none },
    { status: 200, body: { ...none, paired: [{ id: 9, headword: 'remake', meaning: '重做', learned: true }] } },
    { status: 200, body: none },
  ]
  replies['GET /api/words?q=rema'] = [{ status: 200, body: { words: [{ ...word, status: 'new', known: false, dueInDays: null }, { ...word, id: 9, headword: 'remake', status: 'new', known: false, dueInDays: null }], similar: false } }]
  replies['PUT /api/words/7/pairs/9'] = [{ status: 204 }]
  replies['DELETE /api/words/7/pairs/9'] = [{ status: 204 }]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' ')
  await userEvent.click(screen.getByText('同字根、容易搞混的單字'))
  await userEvent.click(await screen.findByRole('button', { name: '加一個我會搞混的單字' }))
  await userEvent.type(screen.getByRole('searchbox', { name: '和哪個單字搞混？' }), 'p12{Backspace>3/}rema')
  await userEvent.click(await screen.findByRole('button', { name: /remake.*加入/ }))
  expect(requests.map(({ key }) => key).filter((key) => key.startsWith('GET /api/words?q='))).toEqual(['GET /api/words?q=rema'])
  expect(await screen.findByRole('heading', { name: '我會搞混的' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '拿掉 remake' }))
  await vi.waitFor(() => expect(screen.queryByRole('heading', { name: '我會搞混的' })).not.toBeInTheDocument())
  replies['PUT /api/words/7/pairs/9'] = [{ status: 204 }]
  await userEvent.click(screen.getByRole('button', { name: '加回來' }))
})

test('a note that was not saved explicitly is kept when the word is rated', async () => {
  replies['PUT /api/words/7/note'] = [{ status: 204 }]
  replies['PUT /api/words/7/reviews'] = [reviewed]
  replies['DELETE /api/words/7/reviews'] = [{ status: 204 }]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' ')
  await userEvent.click(screen.getByRole('button', { name: '寫自己的記法' }))
  await userEvent.type(screen.getByRole('textbox', { name: '我的記法' }), '墨水喝飽')
  await new Promise((resolve) => setTimeout(resolve, 450))
  await userEvent.click(screen.getByRole('button', { name: /想起來了/ }))
  await userEvent.click(await screen.findByRole('button', { name: '復原上一次評分' }))
  expect(await screen.findByText('墨水喝飽')).toBeInTheDocument()
  expect(requests.find(({ key }) => key === 'PUT /api/words/7/note')?.body).toEqual({ text: '墨水喝飽' })
})

test('a rating can still be undone after leaving the round', async () => {
  replies['PUT /api/words/7/reviews'] = [reviewed]
  replies['DELETE /api/words/7/reviews'] = [{ status: 204 }]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' 3')
  expect(await screen.findByText('今天想起 1 個單字。')).toBeInTheDocument()
  cleanup()
  replies['GET /api/queue'] = [{ status: 200, body: { items: [], learnedToday: 0, recalledToday: 1, spare: [], knownToday: 0 } }]
  open('/study')
  await userEvent.click(await screen.findByRole('button', { name: '復原上一次評分' }))
  expect(await screen.findByText('可重新裝填的')).toBeInTheDocument()
  expect(requests.some(({ key }) => key.startsWith('DELETE'))).toBe(true)
})

test('a word without a common phrase has the phrase of its example stressed', async () => {
  const text = 'We carry a refillable pen.'
  const example = { text, translation: '我們帶可補充的筆。', focus: ['refillable'], underlines: [{ start: 3, end: 25 }], audio: null }
  const pattern = { phrase: 'a refillable pen', meaning: '可補充的筆' }
  const answer = async (shown: object) => {
    replies['GET /api/queue'] = [{ status: 200, body: { items: [{ mode: 'review', word: { ...word, examples: [example], ...shown }, section, next: { recalled: 3, easy: 9 } }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 } }]
    open('/study')
    await screen.findByRole('heading', { name: 'refillable' })
    await userEvent.keyboard(' ')
    return screen.getByText('refillable', { selector: 'strong' }).parentElement
  }
  expect(await answer({})).toHaveClass('font-bold')
  cleanup()
  localStorage.clear()
  expect(await answer({ pattern })).not.toHaveClass('font-bold')
})

test('the previous new word can be seen again', async () => {
  const second = { ...word, id: 8, headword: 'replay' }
  replies['GET /api/queue'] = [
    { status: 200, body: { items: [word, second].map((item) => ({ mode: 'learn', word: item, section, next: null })), learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 } },
  ]
  replies['PUT /api/words/7/card'] = [{ status: 204 }]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  expect(screen.getByText(/新單字/)).toHaveTextContent('新單字 1 / 2')
  await userEvent.keyboard(' ')
  await screen.findByRole('heading', { name: 'replay' })
  expect(screen.getByText(/新單字/)).toHaveTextContent('新單字 2 / 2')
  await userEvent.click(screen.getByRole('button', { name: '上一個單字' }))
  expect(await screen.findByRole('heading', { name: 'refillable' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '下一個' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '上一個單字' })).not.toBeInTheDocument()
})

test('a review can show the word in a sentence', async () => {
  localStorage.setItem('review-with-sentences', 'on')
  const newSentence = { text: 'The refillable bottle is blue.', translation: '這個可以補充的瓶子是藍色的。', focus: ['refillable'] }
  replies['GET /api/queue'][0].body = { items: [{ mode: 'review', word: { ...word, newSentence }, section, next: { recalled: 3, easy: 9 } }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }
  open('/study')
  expect(await screen.findByRole('heading', { name: 'refillable' })).toBeInTheDocument()
  expect(screen.getByText(/bottle is blue/)).toBeInTheDocument()
  expect(screen.queryByText(newSentence.translation)).not.toBeInTheDocument()
  await userEvent.keyboard(' ')
  expect(await screen.findByText(newSentence.translation)).toBeInTheDocument()
})

test('a word without a simple meaning says so instead of ignoring the tap', async () => {
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' ')
  await userEvent.click(await screen.findByText('This'))
  expect(screen.getByRole('region', { name: '查「This」' })).toHaveTextContent('這個字沒有收錄意思')
  expect(screen.getByRole('link', { name: '用 Google 翻譯' })).toHaveAttribute('href', expect.stringContaining('text=This'))
})

test('plain words in an example can be looked up while studying', async () => {
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' ')
  await userEvent.click(await screen.findByText('pen'))
  expect(screen.getByRole('region', { name: '查「pen」' })).toHaveTextContent('筆')
  await userEvent.click(screen.getByRole('region', { name: '查「pen」' }))
  expect(screen.getByRole('region', { name: '查「pen」' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('heading', { name: 'refillable' }))
  expect(screen.queryByRole('region', { name: '查「pen」' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByText('pen'))
  await userEvent.click(screen.getByRole('button', { name: '關閉' }))
  expect(screen.queryByRole('region', { name: '查「pen」' })).not.toBeInTheDocument()
})

test('reopening the app after a finished round stays on the finish, and another round starts when asked', async () => {
  replies['PUT /api/words/7/reviews'] = [reviewed]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' 3')
  expect(await screen.findByText('今天想起 1 個單字。')).toBeInTheDocument()
  cleanup()
  open('/study')
  expect(await screen.findByText('今天想起 1 個單字。')).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'refillable' })).not.toBeInTheDocument()
  cleanup()
  open('/')
  await userEvent.click(await screen.findByRole('link', { name: /再做一輪|開始/ }))
  expect(await screen.findByRole('heading', { name: 'refillable' })).toBeInTheDocument()
})

test('a rating from an earlier day is not offered for undoing', async () => {
  replies['PUT /api/words/7/reviews'] = [reviewed]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' 3')
  expect(await screen.findByText('今天想起 1 個單字。')).toBeInTheDocument()
  cleanup()
  for (const key of ['undo-steps', 'study-round']) {
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), day: '2026-03-09' }))
  }
  open('/study')
  expect(await screen.findByRole('heading', { name: 'refillable' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '復原上一次評分' })).not.toBeInTheDocument()
})

test('a word forgotten on several days asks for another way to remember it until a note is written', async () => {
  const hardWord = { ...word, id: 71, note: '' }
  replies['GET /api/queue'] = [{ status: 200, body: { items: [{ mode: 'review', word: hardWord, section, next: null, daysForgotten: 3 }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 } }]
  replies['PUT /api/words/71/note'] = [{ status: 204 }]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  expect(screen.queryByText(/換個方法記/)).not.toBeInTheDocument()
  await userEvent.keyboard(' ')
  expect(screen.getByText(/有 3 天忘記過/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '換個方法記' }))
  await userEvent.type(screen.getByRole('textbox', { name: '我的記法' }), '再倒滿一杯')
  await userEvent.click(screen.getByRole('button', { name: '存起來' }))
  expect(screen.getByText('再倒滿一杯')).toBeInTheDocument()
  expect(screen.queryByText(/換個方法記/)).not.toBeInTheDocument()
})

test('a rare word says so, and a word in between says nothing', async () => {
  const next = { recalled: 3, easy: 9 }
  const items = [{ mode: 'review', word: { ...word, frequency: 'rare' }, section, next }, { mode: 'review', word: { ...word, id: 8, headword: 'refit', frequency: '' }, section, next }]
  replies['GET /api/queue'] = [{ status: 200, body: { items, learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 } }]
  replies['PUT /api/words/7/reviews'] = [reviewed]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  expect(screen.getByText('少見字')).toBeInTheDocument()
  await userEvent.keyboard(' 2')
  await screen.findByRole('heading', { name: 'refit' })
  expect(screen.queryByText(/見字/)).not.toBeInTheDocument()
})

test('a round is started, undone and left from the keyboard', async () => {
  replies['PUT /api/words/7/reviews'] = [reviewed]
  replies['DELETE /api/words/7/reviews'] = [{ status: 204 }]
  open('/')
  await screen.findByRole('link', { name: '開始' })
  await userEvent.keyboard('{Enter}')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard('{Enter}2')
  expect(await screen.findByText('今天想起 1 個單字。')).toBeInTheDocument()
  await userEvent.keyboard('{Control>}z{/Control}')
  expect(await screen.findByText('可重新裝填的')).toBeInTheDocument()
  await userEvent.keyboard('{Escape}')
  expect(await screen.findByRole('link', { name: /開始|繼續/ })).toBeInTheDocument()
})

test('Escape closes the explanation of a word before it leaves the round', async () => {
  const examples = [{ text: 'My pen is refillable.', translation: '我的筆可以換芯。', focus: ['refillable'] }]
  replies['GET /api/queue'] = [{ status: 200, body: { items: [{ mode: 'review', word: { ...word, examples }, section, next: { recalled: 3, easy: 9 } }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 } }]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' ')
  await userEvent.click((await screen.findAllByText('pen'))[0])
  expect(await screen.findByRole('region', { name: '查「pen」' })).toBeInTheDocument()
  await userEvent.keyboard('{Escape}')
  expect(screen.queryByRole('region', { name: '查「pen」' })).not.toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'refillable' })).toBeInTheDocument()
})

test('a story opened from a card starts at the word and comes back to the open answer', async () => {
  const story = { readingId: 3, title: 'Two Pens', text: 'Her pens were refillable.', focus: ['refillable'], paragraphText: 'It was a cold day. Her pens were refillable.', paragraphTranslation: '那天很冷。她的筆可以補充。', isEpisode: true }
  replies['GET /api/queue'] = [{ status: 200, body: { items: [{ mode: 'review', word: { ...word, id: 71, story, storyIds: [3, 4] }, section, next: { recalled: 3, easy: 9 } }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 } }]
  const paragraphs = [{ text: 'It was a cold day.', translation: '那天很冷。', focus: [] }, { text: story.text, translation: story.paragraphTranslation, focus: story.focus }]
  replies['GET /api/readings/3'] = [{ status: 200, body: { id: 3, title: 'Two Pens', translation: '兩枝筆', page: 5, extra: true, own: false, finished: false, paragraphs } }]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' ')
  expect(screen.queryByText(/篇短文用到這個單字/)).not.toBeInTheDocument()
  await userEvent.click(screen.getByText('還有 1 句'))
  expect(screen.getByText('還有 1 句').closest('details')).toHaveTextContent('Her pens were refillable.')
  await userEvent.click(screen.getByRole('link', { name: '讀過的連載小說：Two Pens' }))
  await userEvent.click(await screen.findByRole('link', { name: '回到單字卡' }))
  expect(await screen.findByRole('button', { name: /想起來了/ })).toBeInTheDocument()
  expect(screen.getByText('還有 1 句').closest('details')).toHaveAttribute('open')
  expect(Element.prototype.scrollIntoView).toHaveBeenCalledOnce()
})

test('a word asked again before the server answers offers the same two choices as after', async () => {
  const waiting = { mode: 'review', word, section, missedToday: 1, next: null }
  replies['GET /api/queue'] = [{ status: 200, body: { items: [waiting], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 } }]
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' ')
  expect(await screen.findByRole('button', { name: /想起來了/ })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /很熟/ })).not.toBeInTheDocument()
})

test('the first check of a word said to be known says so until it is forgotten', async () => {
  const known = { mode: 'review', word, section, confirmsKnown: true, next: { recalled: 40, easy: 60 } }
  replies['GET /api/queue'] = [{ status: 200, body: { items: [known], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 } }]
  replies['PUT /api/words/7/reviews'] = [reviewed]
  open('/study')
  expect(await screen.findByText('早就會了的，確認一次')).toBeInTheDocument()
  await userEvent.keyboard(' 1')
  await waitFor(() => expect(screen.queryByText('早就會了的，確認一次')).not.toBeInTheDocument())
  expect(screen.getByRole('heading', { name: 'refillable' })).toBeInTheDocument()
})
