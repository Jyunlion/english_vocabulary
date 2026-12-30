import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { fieldAtTop, followScreenTop } from '@/lib/screen-top'
import { studyDay } from '@/lib/kept-today'
import { followAnimations, noRelatedTerms, onWideScreen, open, replies, section, summary, word } from './app-test-kit'

const listed = { ...section, wordCount: 1, learnedCount: 1, firmCount: 0 }

function holdRequests(path: string) {
  const send = window.fetch
  vi.stubGlobal('fetch', (url: string, init?: RequestInit) => (url === `/api${path}` ? new Promise(() => undefined) : send(url, init)))
}

function keepCopies(copies: Record<string, unknown>) {
  const stored = new Map(Object.entries(copies).map(([path, value]) => [`/copies${path}`, new Response(JSON.stringify(value), { headers: { 'X-Saved-On': studyDay() } })]))
  vi.stubGlobal('caches', { open: async () => ({ put: async () => undefined }), match: async (key: string) => stored.get(key)?.clone(), delete: async () => true })
}

test('the field of today grows into the one of the round', async () => {
  const animate = followAnimations(false)
  open('/')
  await userEvent.click(await screen.findByRole('link', { name: /開始/ }))
  await screen.findByRole('heading', { name: 'refillable' })
  expect(animate.mock.calls.some(([frames]) => 'clipPath' in (frames as object))).toBe(true)
})

test('nothing grows for someone who asked for less motion', async () => {
  const animate = followAnimations(true)
  open('/')
  await userEvent.click(await screen.findByRole('link', { name: /開始/ }))
  await screen.findByRole('heading', { name: 'refillable' })
  expect(animate).not.toHaveBeenCalled()
})

test('leaving a round shows what is left before the server has answered', async () => {
  const second = { ...word, id: 8, headword: 'reusable' }
  const items = [word, second].map((word) => ({ mode: 'review', word, section, next: { recalled: 3, easy: 9 } }))
  replies['GET /api/queue'] = [{ status: 200, body: { items, learnedToday: 0, recalledToday: 0, spare: [], knownToday: 0 } }]
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, date: studyDay(), reviewsInRound: 2, reviewsDue: 2 } }]
  replies['PUT /api/words/7/reviews'] = [{ status: 200, body: { dueOn: '2026-03-13', next: { recalled: 3, easy: 9 } } }]
  open('/')
  await userEvent.click(await screen.findByRole('link', { name: /開始/ }))
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.keyboard(' 2')
  await screen.findByRole('heading', { name: 'reusable' })
  holdRequests('/summary')
  await userEvent.click(screen.getByRole('link', { name: '離開，進度已保留' }))
  expect(await screen.findByRole('heading', { name: '複習 1 個' })).toBeInTheDocument()
  expect(screen.getByRole('progressbar', { name: '今天的份' })).toHaveAttribute('value', '1')
})

test('a group shows its form and meaning while its words are still loading', async () => {
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [listed] } }]
  holdRequests('/sections/1')
  open('/book/1')
  expect(await screen.findByRole('heading', { name: 're-' })).toBeInTheDocument()
  expect(screen.getByText('again')).toBeInTheDocument()
})

test('the book opens with what was kept on the device while the server is slow', async () => {
  keepCopies({ '/sections': { sections: [listed] }, '/readings': { readings: [] }, '/affixes': { affixes: [] }, '/related-terms': noRelatedTerms })
  replies['GET /api/postponed-words'] = [{ status: 200, body: { words: [] } }]
  holdRequests('/sections')
  open('/book')
  expect(await screen.findByRole('button', { name: 'Part 1 的 1 類' })).toBeInTheDocument()
})

test('a round never starts with words kept on the device while newer ones are on the way', async () => {
  const learned = { today: studyDay(), days: [], lookalikes: [], oftenForgotten: [{ ...word, status: 'learning', known: false, dueInDays: 1, times: 2 }], forgottenLately: [], sectionsLately: [], recall: { reviewed: 0, remembered: 0 }, recallBefore: { reviewed: 0, remembered: 0 }, firmCount: 0, upcoming: [] }
  keepCopies({ '/learned': { ...learned, days: [{ date: studyDay(), words: learned.oftenForgotten }] } })
  replies['GET /api/summary'] = [{ status: 200, body: { ...summary, date: studyDay() } }]
  holdRequests('/learned')
  open('/learned')
  await userEvent.click(await screen.findByRole('link', { name: /^常忘記的/ }))
  expect(await screen.findByText('載入中')).toBeInTheDocument()
  expect(screen.queryByText('要怎麼練習？')).toBeNull()
})

test('the colour around the page follows the field at the top of the screen, also after turning the phone', () => {
  onWideScreen()
  let report: (entries: unknown[]) => void = () => undefined
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: typeof report) {
        report = callback
      }
      observe() {}
      unobserve() {}
    },
  )
  const field = document.body.appendChild(document.createElement('div'))
  const width = vi.spyOn(field, 'getBoundingClientRect').mockReturnValue({ width: 390 } as DOMRect)
  followScreenTop()
  const stop = fieldAtTop(field)
  const root = document.documentElement
  report([{ target: field, isIntersecting: true, boundingClientRect: { width: 390 } }])
  expect(root).toHaveAttribute('data-field-top')
  report([{ target: field, isIntersecting: false, boundingClientRect: { width: 390 } }])
  expect(root).not.toHaveAttribute('data-field-top')
  vi.spyOn(root, 'clientWidth', 'get').mockReturnValue(390)
  report([{ target: field, isIntersecting: true, boundingClientRect: { width: 390 } }])
  expect(root).toHaveAttribute('data-field-top')
  vi.spyOn(root, 'clientWidth', 'get').mockReturnValue(844)
  width.mockReturnValue({ width: 672 } as DOMRect)
  window.dispatchEvent(new Event('resize'))
  expect(root).not.toHaveAttribute('data-field-top')
  vi.restoreAllMocks()
  stop?.()
  field.remove()
})
