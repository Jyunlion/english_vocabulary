import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from 'vitest'
import { recordedProblems } from '@/lib/problems'
import { replies, requests, section } from './app-test-kit'

const reload = vi.fn()
const later = vi.hoisted(() => ({ answer: () => Promise.resolve() }))

beforeEach(() => {
  vi.resetModules()
  reload.mockReset()
  later.answer = () => Promise.resolve()
  vi.doMock('./later-pages', async (original) => {
    await later.answer()
    return original()
  })
  vi.doMock('@/lib/new-version', async (original) => {
    const actual = await original<typeof import('@/lib/new-version')>()
    return { ...actual, reloadOnce: () => actual.reloadOnce(reload) }
  })
  replies['GET /api/health'] = [{ status: 200, body: {} }]
  replies['GET /api/sections'] = [{ status: 200, body: { sections: [{ ...section, wordCount: 1, learnedCount: 0 }] } }]
})

afterEach(() => {
  cleanup()
  vi.doUnmock('./later-pages')
  vi.doUnmock('@/lib/new-version')
})

async function openApp(path: string) {
  window.history.replaceState(null, '', path)
  const { render } = await import('@testing-library/react')
  const { App } = await import('./app')
  return render(<App />)
}

const unavailable = () => Promise.reject(new TypeError('Failed to fetch dynamically imported module'))

test('the other pages are fetched once today has settled, before anyone asks for them', async () => {
  const asked = vi.fn(() => Promise.resolve())
  later.answer = asked
  await openApp('/')
  await screen.findByRole('link', { name: '開始' })
  await vi.waitFor(() => expect(asked).toHaveBeenCalledOnce())
})

test('the page in view stays until the next one has arrived', async () => {
  let arrive = () => undefined as void
  later.answer = () => new Promise<void>((resolve) => (arrive = resolve))
  await openApp('/')
  await screen.findByRole('link', { name: '開始' })
  await act(async () => screen.getByRole('link', { name: '全書' }).click())
  expect(window.location.pathname).toBe('/book')
  expect(screen.getByRole('link', { name: '開始' })).toBeInTheDocument()
  await act(async () => arrive())
  expect(await screen.findByRole('heading', { name: '全書' })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: '開始' })).not.toBeInTheDocument()
})

test('a page gone after a new release opens the new version once, then offers another try', async () => {
  later.answer = unavailable
  const first = await openApp('/learned')
  await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce())
  expect(recordedProblems().at(-1)?.what).toContain('頁面下載不完整')
  first.unmount()
  vi.resetModules()
  await openApp('/learned')
  expect(await screen.findByRole('button', { name: '再試一次' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '回到今天' })).toBeInTheDocument()
  expect(reload).toHaveBeenCalledOnce()
})

test('a missing page stays as it is when fetching in the background fails again', async () => {
  later.answer = unavailable
  await openApp('/learned')
  await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce())
  const { followLaterPages, laterPages, loadLaterPages } = await import('./load-later-pages')
  const seen = [laterPages()]
  const unfollow = followLaterPages(() => seen.push(laterPages()))
  onTestFinished(() => void unfollow())
  await act(() => loadLaterPages())
  expect(new Set(seen)).toEqual(new Set(['missing']))
})

test('without a connection a missing page waits and opens by itself afterwards', async () => {
  later.answer = unavailable
  replies['GET /api/health'] = [{ status: 503, body: {} }, { status: 200, body: {} }]
  await openApp('/book')
  expect(await screen.findByText('現在連不上網站，連上後會自動載入')).toBeInTheDocument()
  later.answer = () => Promise.resolve()
  window.dispatchEvent(new Event('online'))
  expect(await screen.findByRole('heading', { name: '全書' })).toBeInTheDocument()
  expect(reload).not.toHaveBeenCalled()
})

test('a missing page leaves a round alone', async () => {
  later.answer = vi.fn(unavailable)
  await openApp('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await vi.waitFor(() => expect(later.answer).toHaveBeenCalled())
  await userEvent.click(screen.getByRole('button', { name: '看答案' }))
  expect(await screen.findByRole('button', { name: /想起來了/ })).toBeInTheDocument()
  expect(reload).not.toHaveBeenCalled()
  expect(requests.map(({ key }) => key)).not.toContain('GET /api/health')
})
