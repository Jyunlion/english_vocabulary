import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { startSession } from '@/features/study/session'
import { keep } from '@/lib/kept-today'
import { section, word, noRelatedTerms, replies, requests, changesSent, open } from './app-test-kit'

test('searching replaces the section list and waits for typing to pause', async () => {
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [{ ...section, wordCount: 1, learnedCount: 0, firmCount: 0 }] } }]
  replies['GET /api/words?q=r'] = [{ status: 200, body: { words: [], similar: false } }]
  replies['GET /api/words?q=refill'] = [{ status: 200, body: { words: [{ ...word, status: 'learning', known: false, dueInDays: 7, affix: 're-' }], similar: false } }]
  open('/book')
  expect(await screen.findByRole('heading', { name: 'Part 1' })).toBeInTheDocument()
  await userEvent.keyboard('/')
  expect(screen.getByRole('searchbox', { name: '搜尋單字' })).toHaveFocus()
  await userEvent.keyboard('refill')
  expect(await screen.findByText('找到 1 個單字。')).toBeInTheDocument()
  expect(screen.getByText('refillable', { selector: 'summary span' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Part 1' })).not.toBeInTheDocument()
  expect(requests.filter(({ key }) => key.includes('/words'))).toHaveLength(2)
  await userEvent.clear(screen.getByRole('searchbox'))
  expect(await screen.findByRole('heading', { name: 'Part 1' })).toBeInTheDocument()
})

test('a prefix typed with its hyphen finds the words spelled with it', async () => {
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [{ ...section, wordCount: 1, learnedCount: 0, firmCount: 0 }] } }]
  replies['GET /api/words?q=re'] = [{ status: 200, body: { words: [{ ...word, status: 'new', known: false, dueInDays: null, affix: 're-' }], similar: false } }]
  open('/book?q=re-')
  expect(await screen.findByText('找到 1 個單字。')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '字首、字根、字尾' })).toBeInTheDocument()
})

test('a misspelled search offers words with a similar spelling', async () => {
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [] } }]
  replies['GET /api/words?q=refilable'] = [{ status: 200, body: { words: [{ ...word, status: 'new', known: false, dueInDays: null, affix: 're-' }], similar: true } }]
  open('/book?q=refilable')
  expect(await screen.findByText('找不到「refilable」，拼法接近的有：')).toBeInTheDocument()
  expect(screen.getByText('refillable', { selector: 'summary span' })).toBeInTheDocument()
})

test('searching for a common word outside the book shows what it means', async () => {
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [] } }]
  replies['GET /api/glosses'] = [{ status: 200, body: { glosses: { lamp: '燈' } } }]
  replies['PUT /api/saved-words/lamp'] = [{ status: 204 }]
  replies['GET /api/words?q=lamps'] = [{ status: 200, body: { words: [{ ...word, status: 'new', known: false, dueInDays: null, affix: 're-' }], similar: true } }]
  open('/book?q=lamps')
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('「lamps」不是這本書的單字，一般的意思是：燈'))
  expect(screen.queryByText(/拼法接近/)).not.toBeInTheDocument()
  expect(screen.queryByText('refillable')).not.toBeInTheDocument()
  await userEvent.click(await screen.findByRole('button', { name: '加入練習' }))
  await waitFor(() => expect(requests.find(({ key }) => key === 'PUT /api/saved-words/lamp')?.body).toEqual({ meaning: '燈', sentence: '', focus: '' }))
})

test('searching for a form of a word in the book also shows what the form itself means', async () => {
  const found = [{ ...word, status: 'new', known: false, dueInDays: null, affix: 're-' }]
  replies['GET /api/glosses'] = [{ status: 200, body: { glosses: { refillables: '補充包', refillable: '可補充的' } } }]
  replies['GET /api/words?q=refillables'] = [{ status: 200, body: { words: found, similar: false } }]
  replies['GET /api/words?q=refillable'] = [{ status: 200, body: { words: found, similar: false } }]
  open('/book?q=refillables')
  expect(await screen.findByText('「refillables」一般的意思是：補充包。找到 1 個單字。')).toHaveClass('sr-only')
  expect(screen.getByText('補充包')).toBeInTheDocument()
  expect(screen.queryByText('書裡沒有')).not.toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '單字' }).parentElement).toHaveTextContent('單字1 個')
  cleanup()
  open('/book?q=refillable')
  expect(await screen.findByText('找到 1 個單字。')).toBeInTheDocument()
})

test('a misspelt common word leads to the right spelling', async () => {
  vi.mocked(Math.random).mockReturnValue(0.5)
  replies['GET /api/glosses'] = [{ status: 200, body: { glosses: { friend: '朋友', lamp: '燈' } } }]
  replies['GET /api/words?q=freind'] = [{ status: 200, body: { words: [], similar: false } }]
  replies['GET /api/words?q=friend'] = [{ status: 200, body: { words: [], similar: false } }]
  open('/book?q=freind')
  await userEvent.click(await screen.findByRole('link', { name: /^friend ?朋友/ }))
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('「friend」不是這本書的單字，一般的意思是：朋友'))
  expect(screen.getByRole('searchbox', { name: '搜尋單字' })).toHaveValue('friend')
})

test('a common word outside the book is found by its Chinese meaning', async () => {
  vi.mocked(Math.random).mockReturnValue(0.5)
  const query = encodeURIComponent('冰箱')
  replies['GET /api/glosses'] = [{ status: 200, body: { glosses: { fridge: '冰箱', lamp: '燈' } } }]
  replies[`GET /api/words?q=${query}`] = [{ status: 200, body: { words: [], similar: false } }]
  replies['GET /api/words?q=fridge'] = [{ status: 200, body: { words: [], similar: false } }]
  open(`/book?q=${query}`)
  expect(await screen.findByText('這本書沒有「冰箱」，意思相近的常用字：')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: /^fridge ?冰箱/ }))
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('「fridge」不是這本書的單字，一般的意思是：冰箱'))
})

test('a work term without a word of its own leads to the everyday words for it', async () => {
  const query = encodeURIComponent('權限')
  replies[`GET /api/words?q=${query}`] = [{ status: 200, body: { words: [], similar: false } }]
  open(`/book?q=${query}`)
  expect(await screen.findByText('這本書沒有「權限」，意思相近的常用字：')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /^permission ?許可，權限/ })).toHaveAttribute('href', '/book?q=permission')
})

test('searching for business leads to the stories from work', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
  const query = encodeURIComponent('商業')
  const story = { id: 3, title: 'A Late Order', translation: '晚到的訂單（通知）', page: 2, extra: true, own: false, finished: false }
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [{ ...section, wordCount: 1, learnedCount: 1, firmCount: 0 }] } }]
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [story, { ...story, id: 4, title: 'First Rain', translation: '第一場雨' }] } }]
  replies[`GET /api/words?q=${query}`] = [{ status: 200, body: { words: [], similar: false } }]
  open(`/book?q=${query}`)
  await userEvent.click(await screen.findByRole('link', { name: '信件與公告，1 篇' }))
  expect(await screen.findByRole('link', { name: /A Late Order/ })).toBeInTheDocument()
  expect(screen.getByRole('searchbox', { name: '搜尋單字' })).toHaveValue('')
})

test('common words with the same Chinese meaning follow the words of the book', async () => {
  const query = encodeURIComponent('承諾')
  const via = { relation: 'derivative', term: 'promise', partOfSpeech: '', meaning: '承諾' }
  replies['GET /api/glosses'] = [{ status: 200, body: { glosses: { commit: '犯罪；承諾', promise: '承諾', refillable: '承諾', lamp: '燈' } } }]
  replies[`GET /api/words?q=${query}`] = [{ status: 200, body: { words: [{ ...word, status: 'learning', known: false, dueInDays: 7, affix: 're-', via }], similar: false } }]
  open(`/book?q=${query}`)
  const heading = await screen.findByRole('heading', { name: '書以外的常用字' })
  expect(screen.getByText('promise', { selector: 'summary span' }).parentElement).toHaveTextContent('衍生 promise 承諾')
  expect(screen.getByText('refillable', { selector: 'summary span' }).compareDocumentPosition(heading)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  expect(within(heading.parentElement!).getAllByRole('link').map(({ textContent }) => textContent)).toEqual(['promise承諾', 'commit承諾，投入', 'commitment承諾，投入'])
})

test('a search is cleared with one press, and a root is named only when it was not typed', async () => {
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [{ ...section, wordCount: 1, learnedCount: 0, firmCount: 0 }] } }]
  const found = { ...word, status: 'learning', known: false, dueInDays: 7, part: 1 }
  replies['GET /api/words?q=refill'] = [{ status: 200, body: { words: [{ ...found, affix: 'refill-' }, { ...found, id: 8, headword: 'refilled', affix: 'ex-' }], similar: false } }]
  open('/book?q=refill')
  expect(await screen.findByText('ex-')).toHaveClass('text-prefix')
  expect(screen.queryByText('refill-')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '清除搜尋' }))
  expect(screen.getByRole('searchbox', { name: '搜尋單字' })).toHaveFocus()
  expect(await screen.findByRole('heading', { name: 'Part 1' })).toBeInTheDocument()
})

test('coming back to the book keeps the search', async () => {
  replies['GET /api/words?q=refill'] = [{ status: 200, body: { words: [{ ...word, status: 'learning', known: false, dueInDays: 7, affix: 're-' }] } }]
  open('/book?q=refill')
  expect(await screen.findByText('找到 1 個單字。')).toBeInTheDocument()
  expect(screen.getByRole('searchbox', { name: '搜尋單字' })).toHaveValue('refill')
})

test('the book opens at the group being studied, one group at a time', async () => {
  const sections = [
    { ...section, wordCount: 2, learnedCount: 2, firmCount: 0 },
    { ...section, id: 2, group: '測試字尾', affix: '-able', wordCount: 3, learnedCount: 1, firmCount: 0 },
  ]
  replies['GET /api/sections'] = [{ status: 200, body: { sections } }]
  open('/book')
  expect(await screen.findByRole('link', { name: /-able/ })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /re-/ })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /測試字首/ }))
  expect(screen.getByRole('link', { name: /re-/ })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /-able/ })).not.toBeInTheDocument()
})

test('the book map marks what is finished and where the study is, and opens a tile in place', async () => {
  const group = (id: number, part: number, name: string, learnedCount: number) => ({ ...section, id, part, group: `表示「${name}」的字首`, affix: `x${id}-`, wordCount: 4, learnedCount, firmCount: 0 })
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [group(1, 1, '高', 4), group(2, 1, '低', 1), group(3, 1, '遠', 0)] } }]
  open('/book')
  const current = await screen.findByRole('button', { name: /^低 ?字首，學過 1，共 4 個，正在學$/ })
  expect(current).toHaveAttribute('aria-expanded', 'true')
  const far = screen.getByRole('button', { name: /^遠 ?字首，學過 0，共 4 個$/ })
  expect(far).toHaveAttribute('aria-expanded', 'false')
  await userEvent.click(far)
  expect(far).toHaveAttribute('aria-expanded', 'true')
  expect(current).toHaveAttribute('aria-expanded', 'false')
  const opened = document.getElementById(far.getAttribute('aria-controls') as string) as HTMLElement
  expect(within(opened).getByRole('link', { name: /x3-/ })).toHaveAttribute('href', '/book/3')
  expect(far.closest('li')).toContainElement(opened)
  await userEvent.click(far)
  expect(screen.queryByRole('link', { name: /x3-/ })).not.toBeInTheDocument()
})

test('the places above the map lead to a part, to where the study is and to the stories', async () => {
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [{ ...section, wordCount: 4, learnedCount: 4, firmCount: 0 }, { ...section, id: 2, part: 2, group: '表示「低」的字根', wordCount: 4, learnedCount: 1, firmCount: 0 }] } }]
  open('/book')
  const places = within(await screen.findByRole('navigation', { name: '跳到' }))
  await userEvent.click(places.getByRole('button', { name: /^Part 1.*學過 4，共 4 個/ }))
  expect(screen.getByRole('heading', { name: 'Part 1' })).toHaveFocus()
  await userEvent.click(places.getByRole('button', { name: '短文' }))
  expect(screen.getByRole('heading', { name: '短文' })).toHaveFocus()
  await userEvent.click(places.getByRole('button', { name: /^正在學 低 字根/ }))
  expect(screen.getByRole('button', { name: /^低 ?字根.*正在學$/ })).toHaveFocus()
})

test('on a phone the other parts and what is finished fold into one row each, which open in place and stay open', async () => {
  const group = (id: number, part: number, name: string, learnedCount: number) => ({ ...section, id, part, group: `表示「${name}」的字首`, affix: `x${id}-`, wordCount: 4, learnedCount, firmCount: 0 })
  const finished = ['高', '低', '遠', '近'].map((name, index) => group(index + 10, 2, name, 4))
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [group(1, 1, '前', 4), group(2, 1, '後', 4), ...finished, group(20, 2, '左', 1), group(30, 3, '右', 0)] } }]
  open('/book')
  const part = await screen.findByRole('button', { name: 'Part 1 的 2 類' })
  expect(part).toHaveAttribute('aria-expanded', 'false')
  expect(screen.queryByRole('button', { name: /^前/ })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^高/ })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: /^左.*正在學$/ })).toHaveAttribute('aria-expanded', 'true')
  expect(screen.queryByRole('button', { name: /^右/ })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '學完的 4 類' }))
  expect(screen.getByRole('button', { name: /^高/ })).toBeInTheDocument()
  await userEvent.click(part)
  await userEvent.click(screen.getByRole('button', { name: /^前/ }))
  expect(screen.getByRole('link', { name: /x1-/ })).toBeInTheDocument()
  cleanup()
  open('/book')
  expect(await screen.findByRole('button', { name: /^後/ })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /^高/ })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Part 1 的 2 類' }))
  expect(screen.queryByRole('button', { name: /^後/ })).not.toBeInTheDocument()
})

test('on a phone what is far ahead folds, and closing it over an open group keeps the row in place', async () => {
  const group = (id: number, part: number, name: string, learnedCount: number) => ({ ...section, id, part, group: `表示「${name}」的字首`, affix: `x${id}-`, wordCount: 4, learnedCount, firmCount: 0 })
  const ahead = ['甲', '乙', '丙', '丁', '戊', '己'].map((name, index) => group(index + 10, 1, name, 0))
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [group(1, 1, '前', 1), ...ahead, group(20, 1, '庚', 2), group(30, 2, '右', 0)] } }]
  open('/book')
  const row = await screen.findByRole('button', { name: '還沒開始的 4 類' })
  for (const name of [/^前/, /^甲/, /^乙/, /^庚/]) expect(screen.getByRole('button', { name })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^丙/ })).not.toBeInTheDocument()
  await userEvent.click(row)
  await userEvent.click(screen.getByRole('button', { name: /^丙/ }))
  expect(screen.getByRole('link', { name: /x12-/ })).toBeInTheDocument()
  const scrollBy = vi.fn()
  vi.stubGlobal('scrollBy', scrollBy)
  let top = 100
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({ top: (top += 200), bottom: 0 }) as DOMRect)
  await userEvent.click(row)
  expect(row).toHaveAttribute('aria-expanded', 'false')
  expect(screen.queryByRole('button', { name: /^丙/ })).not.toBeInTheDocument()
  expect(scrollBy).toHaveBeenCalledWith(0, 200)
  await userEvent.click(within(screen.getByRole('navigation', { name: '跳到' })).getByRole('button', { name: /^Part 2/ }))
  expect(screen.getByRole('button', { name: /^右/ })).toBeInTheDocument()
})

test('a link to a finished group opens the part it is folded in', async () => {
  const group = (id: number, part: number, name: string, learnedCount: number) => ({ ...section, id, part, group: `表示「${name}」的字首`, affix: `x${id}-`, wordCount: 4, learnedCount, firmCount: 0 })
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [group(1, 1, '前', 4), group(3, 3, '右', 0)] } }]
  open(`/book?open=${encodeURIComponent('1-表示「前」的字首')}`)
  expect(await screen.findByRole('link', { name: /x1-/ })).toBeInTheDocument()
  const scrollBy = vi.fn()
  vi.stubGlobal('scrollBy', scrollBy)
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return { top: this.isConnected ? 400 : 0, bottom: 440 } as DOMRect
  })
  await userEvent.click(screen.getByRole('button', { name: /^前/ }))
  expect(screen.queryByRole('link', { name: /x1-/ })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: /^前/ })).toHaveFocus()
  await userEvent.click(screen.getByRole('button', { name: /^前/ }))
  await userEvent.click(screen.getByRole('button', { name: 'Part 1 的 1 類' }))
  expect(scrollBy).not.toHaveBeenCalled()
  expect(screen.queryByRole('link', { name: /x1-/ })).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: /x3-/ })).toBeInTheDocument()
})

test('a list of stories opens below its row, one at a time, without moving the tiles', async () => {
  const story = (id: number, title: string, own: boolean) => ({ id, title, translation: '', page: 0, extra: !own, own, finished: false })
  replies['GET /api/readings'] = [{ status: 200, body: { readings: [story(1, 'First Rain', false), story(2, 'My Note', true)] } }]
  open('/book')
  const extra = await screen.findByRole('button', { name: /^延伸短文/ })
  await userEvent.click(extra)
  expect(document.getElementById(extra.getAttribute('aria-controls')!)).toContainElement(screen.getByRole('link', { name: /First Rain/ }))
  await userEvent.click(screen.getByRole('button', { name: /^我的文章/ }))
  expect(extra).toHaveAttribute('aria-expanded', 'false')
  expect(screen.getByRole('link', { name: /My Note/ })).toBeInTheDocument()
})

test('the stories are listed even when the book has no words', async () => {
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [] } }]
  open('/book')
  expect(await screen.findByRole('link', { name: '匯入單字檔和音檔' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '貼上自己找的英文文章' })).toBeInTheDocument()
})

test('the book explains how all of its words are learned', async () => {
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [{ id: 1, part: 1, group: '表示「再」的字首', affix: 're-', variants: [], meaning: 'again', wordCount: 1898, learnedCount: 0, firmCount: 0 }] } }]
  replies['GET /api/related-terms'] = [{ status: 200, body: { ...noRelatedTerms, size: { headwords: 1704, derivatives: 876, synonyms: 601 }, remembered: 5 } }]
  open('/book')
  await userEvent.click(await screen.findByText('書裡有幾個字'))
  expect(screen.getByText('1,704')).toBeInTheDocument()
  expect(screen.getByText(/共 1,898 個/)).toBeInTheDocument()
  expect(screen.getByText(/記得的衍生字、同義字 5 個/)).toBeInTheDocument()
})

test('a word in the book can be marked as known and questioned again', async () => {
  const found = (standing: object) => ({ status: 200, body: { words: [{ ...word, affix: 're-', ...standing }], similar: false } })
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [] } }]
  replies['GET /api/words?q=refill'] = [
    found({ status: 'new', known: false, dueInDays: null }),
    found({ status: 'learning', known: true, dueInDays: 16 }),
    found({ status: 'learning', known: false, dueInDays: 1 }),
  ]
  keep('tomorrow-round', startSession({ date: '2099-01-01', items: [{ mode: 'learn', word: word, section, next: null }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }), '2099-01-01')
  replies['PUT /api/words/7/known'] = [{ status: 204 }]
  replies['POST /api/reviews'] = [{ status: 204 }]
  open('/book')
  await userEvent.type(await screen.findByRole('searchbox', { name: '搜尋單字' }), 'refill')
  await userEvent.click(await screen.findByText('refillable'))
  await userEvent.click(await screen.findByRole('button', { name: '早就會了，約半個月後確認' }))
  expect(await screen.findByText('16 天後會再考你。')).toBeInTheDocument()
  expect(localStorage.getItem('tomorrow-round')).toBeNull()
  expect(screen.getByText('早就會', { selector: '.sr-only' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '其實不會，明天考我', hidden: true }))
  await userEvent.click(screen.getByRole('button', { name: '不用，照原來的', hidden: true }))
  expect(screen.getByText('16 天後會再考你。')).toBeInTheDocument()
  expect(requests.some(({ key }) => key === 'POST /api/reviews/tomorrow')).toBe(false)
  await userEvent.click(screen.getByRole('button', { name: '其實不會，明天考我', hidden: true }))
  await userEvent.click(screen.getByRole('button', { name: '好，明天考我', hidden: true }))
  expect(await screen.findByText('明天會考你這個單字。')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '其實不會，明天考我', hidden: true })).not.toBeInTheDocument()
  expect(requests.find(({ key }) => key === 'POST /api/reviews/tomorrow')?.body).toEqual({ wordIds: [7] })
})

test('a word that has not come up yet can be learned today', async () => {
  const found = (dueInDays: number | null) => ({ status: 200, body: { words: [{ ...word, id: 8, affix: 're-', status: 'new', known: false, dueInDays }], similar: false } })
  replies['GET /api/words?q=refill'] = [found(null), found(0)]
  replies['PUT /api/words/8/card'] = [{ status: 204 }]
  open('/book?q=refill')
  await userEvent.click(await screen.findByText('refillable', { selector: 'summary span' }))
  expect(screen.getByText('還沒學')).toBeInTheDocument()
  await userEvent.click(await screen.findByRole('button', { name: '今天就學' }))
  expect(await screen.findByText('今天會考你這個單字。')).toBeInTheDocument()
  expect(screen.getByText('還沒回想', { selector: '.sr-only' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '今天就學' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: '早就會了，約半個月後確認' })).toBeInTheDocument()
})

test('a word that has not come up yet can be left for the end, and put back', async () => {
  const found = (postponed: boolean) => ({ status: 200, body: { words: [{ ...word, id: 8, affix: 're-', status: 'new', known: false, dueInDays: null, postponed }], similar: false } })
  replies['GET /api/words?q=refill'] = [found(false), found(true), found(false)]
  replies['PUT /api/words/8/postponement'] = [{ status: 204 }]
  replies['DELETE /api/words/8/postponement'] = [{ status: 204 }]
  open('/book?q=refill')
  await userEvent.click(await screen.findByText('refillable', { selector: 'summary span' }))
  await userEvent.click(await screen.findByRole('button', { name: '放到最後再學' }))
  expect(await screen.findByText('放到最後', { selector: '[role=status]' })).toBeInTheDocument()
  expect(screen.getByText('放到最後', { selector: '.sr-only' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '照原來的順序學' }))
  expect(await screen.findByText('還沒輪到')).toBeInTheDocument()
})

test('postponed words are listed in one place', async () => {
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [{ ...section, wordCount: 5, learnedCount: 2, firmCount: 0 }] } }]
  replies['GET /api/postponed-words'] = [{ status: 200, body: { words: [{ ...word, id: 70, affix: 're-', via: null, status: 'new', known: false, dueInDays: null, postponed: true }] } }]
  open('/book')
  await userEvent.click(await screen.findByRole('link', { name: /放到最後的單字/ }))
  expect(await screen.findByRole('heading', { name: '放到最後的單字' })).toBeInTheDocument()
  await userEvent.click(await screen.findByText('refillable', { selector: 'summary span' }))
  expect(screen.getByRole('button', { name: '照原來的順序學' })).toBeInTheDocument()
})

test('a group names the other groups of the same root', async () => {
  const progress = { ...section, wordCount: 5, learnedCount: 2, firmCount: 0 }
  replies['GET /api/sections/1'] = [{ status: 200, body: { ...section, id: 1, words: [{ ...word, status: 'learning', known: false, dueInDays: 7 }] } }]
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [{ ...progress, id: 1 }, { ...progress, id: 9, part: 4 }, { ...progress, id: 10, affix: 'other-' }] } }]
  open('/book/1')
  const other = await screen.findByRole('link', { name: /Part 4/ })
  expect(other).toHaveAttribute('href', '/book/9')
  expect(other).toHaveTextContent('學過 2，共 5 個')
  expect(screen.queryByRole('link', { name: /other-/ })).not.toBeInTheDocument()
})

test('words known already are picked out a batch at a time', async () => {
  const words = Array.from({ length: 25 }, (_, index) => ({ id: 100 + index, headword: `sample${index}`, page: 10 + index, senses: [{ partOfSpeech: '名', meaning: `樣本${index}` }] }))
  replies['GET /api/unlearned-words'] = [{ status: 200, body: { words } }]
  replies['PUT /api/words/100/known'] = [{ status: 204 }]
  replies['PUT /api/words/101/known'] = [{ status: 204 }]
  replies['DELETE /api/words/101/reviews'] = [{ status: 204 }]
  keep('tomorrow-round', startSession({ date: '2099-01-01', items: [{ mode: 'learn', word: { ...word, id: 100, headword: 'sample0' }, section, next: null }], learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 }), '2099-01-01')
  const { unmount } = open('/book')
  await userEvent.click(await screen.findByRole('link', { name: '挑出早就會的單字' }))
  expect(await screen.findByText(/1–20 \/ 25/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('checkbox', { name: 'sample0' }))
  expect(screen.getByText('樣本0')).toBeInTheDocument()
  expect(localStorage.getItem('tomorrow-round')).toBeNull()
  await userEvent.click(screen.getByRole('checkbox', { name: 'sample1' }))
  await userEvent.click(screen.getByRole('checkbox', { name: /^sample1 ?樣本1$/ }))
  expect(screen.queryByText('樣本1')).not.toBeInTheDocument()
  expect(screen.getByText('1 個存好了，不用再學')).toBeInTheDocument()
  await waitFor(() => expect(changesSent()).toHaveLength(3))
  const [, marked, unmarked] = changesSent()
  expect(unmarked.split('/').at(-1)).toBe(marked.split('/').at(-1))
  await userEvent.click(screen.getByRole('button', { name: '看下 5 個' }))
  expect(screen.getByText(/21–25 \/ 25/)).toBeInTheDocument()
  unmount()
  replies['GET /api/unlearned-words'] = [{ status: 200, body: { words: words.slice(1) } }]
  open('/book/known')
  expect(await screen.findByText(/20–24 \/ 24/)).toBeInTheDocument()
  expect(screen.getByRole('checkbox', { name: 'sample20' })).toBeInTheDocument()
})

test('a word learned on another page is not shown as one still to learn', async () => {
  const found = { ...word, affix: 're-', known: false }
  replies['GET /api/words?q=refill'] = [{ status: 200, body: { words: [{ ...found, status: 'learning', dueInDays: 7 }, { ...found, id: 8, page: 90, status: 'new', dueInDays: null, learnedElsewhere: true }], similar: false } }]
  replies['GET /api/words?q=reload'] = [{ status: 200, body: { words: [{ ...found, id: 8, page: 90, status: 'new', dueInDays: null, learnedElsewhere: true }], similar: false } }]
  open('/book?q=refill')
  expect(await screen.findByText('第 90 頁')).toBeInTheDocument()
  expect(screen.getByText('別頁學過了', { selector: '.sr-only' })).toBeInTheDocument()
  expect(screen.queryByText(/還沒學/)).not.toBeInTheDocument()
  cleanup()
  open('/book?q=reload')
  await userEvent.click(await screen.findByText('別頁學過了', { selector: '.sr-only' }))
  expect(screen.queryByRole('button', { name: '今天就學' })).not.toBeInTheDocument()
})

test('a page number lists the words on that page, ready to practise', async () => {
  const listed = { ...word, status: 'learning', known: false, dueInDays: 7, affix: 're-', page: 62, track: 59 }
  const page = encodeURIComponent('第62頁')
  replies['GET /api/words?q=62'] = [{ status: 200, body: { words: [listed, { ...listed, id: 99, headword: 'relight', status: 'new', dueInDays: null }], similar: false } }]
  replies[`GET /api/words?q=${page}`] = [{ status: 200, body: { words: [listed], similar: false } }]
  open('/book?q=62')
  expect(await screen.findByText('書本第 62 頁有 2 個單字，學過 1 個。')).toBeInTheDocument()
  expect(screen.getAllByText('書本第 62 頁，MP3 059').length).toBeGreaterThan(0)
  expect(screen.getByRole('link', { name: '下一頁' })).toHaveAttribute('href', `/book?q=${encodeURIComponent('第63頁')}`)
  await userEvent.click(screen.getByRole('link', { name: '練習這一頁學過的 1 個' }))
  await waitFor(() => expect(requests.some(({ key }) => key === `GET /api/words?q=${page}`)).toBe(true))
  expect(window.location.pathname).toBe('/pages/62/practice')
  expect(await screen.findByText('1 個')).toBeInTheDocument()
})

test('a phrase found in an example shows that example, and a long list opens in two steps', async () => {
  const examples = [{ text: 'The red kite flew over the hill.', translation: '紅色風箏飛過山丘。', focus: null, audio: null }]
  const words = Array.from({ length: 32 }, (_, index) => ({ ...word, id: index + 1, headword: `kite${index}`, examples: index === 0 ? examples : [], affix: '', via: null }))
  replies['GET /api/words?q=red%20kite'] = [{ status: 200, body: { words, similar: false } }]
  open('/book?q=red%20kite')
  expect(await screen.findByText('找到 32 個單字。')).toBeInTheDocument()
  expect(screen.getAllByText('The red kite flew over the hill.')[0]).toHaveAttribute('lang', 'en')
  expect(screen.queryByText('kite31')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '看其他 2 個' }))
  expect(screen.getByText('kite31')).toBeInTheDocument()
})

test('a word that is not in the book can still be looked up and kept', async () => {
  replies['GET /api/words?q=blorptastic'] = [{ status: 200, body: { words: [], similar: false } }]
  open('/book?q=blorptastic')
  expect(await screen.findByRole('link', { name: '用 Google 翻譯' })).toHaveAttribute('target', '_blank')
  expect(await screen.findByRole('button', { name: '自己寫意思，加入練習' })).toBeInTheDocument()
})

test('a phrase that is not in the book offers its words', async () => {
  const phrase = 'a wooden refill'
  replies[`GET /api/words?q=${encodeURIComponent(phrase)}`] = [{ status: 200, body: { words: [], similar: false } }]
  open(`/book?q=${encodeURIComponent(phrase)}`)
  expect(await screen.findByText('這本書裡找不到「a wooden refill」。可以只找其中一個字：')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'wooden' })).toHaveAttribute('href', '/book?q=wooden')
})

test('a related word can be tapped to hear it', async () => {
  replies['GET /api/words?q=refill'] = [{ status: 200, body: { words: [{ ...word, status: 'learning', known: false, dueInDays: 7, affix: 're-', related: [{ relation: 'derivative', term: 'refiller', partOfSpeech: '名', meaning: '補充的人' }] }], similar: false } }]
  open('/book?q=refill')
  await userEvent.click(await screen.findByText('refillable', { selector: 'summary span' }))
  await userEvent.click(screen.getByRole('button', { name: 'refiller' }))
  expect(within(screen.getByRole('region', { name: '查「refiller」' })).getByText('補充的人')).toBeInTheDocument()
})

test('a word outside the book comes with the sentences of the stories that use it', async () => {
  const paragraphs = [{ readingId: 3, title: 'Two Pens', text: 'It was late. Both lamps went out.', translation: '很晚了。兩盞燈都滅了。' }]
  replies['GET /api/glosses'] = [{ status: 200, body: { glosses: { lamp: '燈' } } }]
  replies['GET /api/words?q=lamp'] = [{ status: 200, body: { words: [], similar: false } }]
  replies['GET /api/paragraphs?form=lamp&form=lamps&form=lamped&form=lamping'] = [{ status: 200, body: { paragraphs } }]
  open('/book?q=lamp')
  const sentence = within(await screen.findByRole('list', { name: '短文裡的句子' }))
  expect(sentence.getByText('lamps')).toBeInTheDocument()
  expect(sentence.getByText('兩盞燈都滅了。')).toBeInTheDocument()
  expect(sentence.queryByText(/It was late/)).not.toBeInTheDocument()
  expect(sentence.getByRole('link', { name: 'Two Pens' })).toHaveAttribute('href', '/readings/3')
})
