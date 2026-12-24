import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { reloadIntoNewVersion } from './new-version'

const reload = vi.fn()
const show = (visibility: 'hidden' | 'visible') => {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(visibility)
  document.dispatchEvent(new Event('visibilitychange'))
}

async function comeBack(minutes: number) {
  show('hidden')
  vi.setSystemTime(Date.now() + minutes * 60_000)
  show('visible')
  await vi.runAllTimersAsync()
}

reloadIntoNewVersion(reload)

beforeEach(() => {
  vi.useFakeTimers()
  reload.mockClear()
  history.replaceState(null, '', '/')
  document.head.innerHTML = '<script type="module" src="/assets/index-old.js"></script>'
  vi.stubGlobal('fetch', vi.fn(async () => new Response('<script src="/assets/index-new.js">')))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.head.innerHTML = ''
})

test('coming back to today after a while loads the new version', async () => {
  await comeBack(30)
  expect(reload).toHaveBeenCalledOnce()
})

test('a round in progress is never interrupted', async () => {
  history.replaceState(null, '', '/study')
  await comeBack(30)
  expect(reload).not.toHaveBeenCalled()
})

test('a short look at another app changes nothing', async () => {
  await comeBack(2)
  expect(fetch).not.toHaveBeenCalled()
})

test('the same version, an error page and no connection change nothing', async () => {
  vi.mocked(fetch).mockResolvedValueOnce(new Response('<script src="/assets/index-old.js">'))
  await comeBack(30)
  vi.mocked(fetch).mockResolvedValueOnce(new Response('', { status: 503 }))
  await comeBack(30)
  vi.mocked(fetch).mockRejectedValueOnce(new TypeError('offline'))
  await comeBack(30)
  expect(reload).not.toHaveBeenCalled()
})
