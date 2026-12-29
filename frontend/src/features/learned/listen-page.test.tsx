import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { keep } from '@/lib/kept-today'

type Playback = { track: number; onEnded: () => void; onUnreachable: () => void }

const { played, stored } = vi.hoisted(() => ({ played: [] as Playback[], stored: new Set<number>() }))

vi.mock('@/lib/use-clip-player', () => {
  const playAll = (track: number, _clips: unknown, onEnded: () => void, onUnreachable: () => void) => void played.push({ track, onEnded, onUnreachable })
  return { useClipPlayer: () => ({ playAll, stop: vi.fn(), playing: null, loading: false, failure: null }) }
})
vi.mock('@/lib/audio-cache', () => ({ preloadAudio: vi.fn(), isStored: async (track: number) => stored.has(track) }))

const { ListenPage } = await import('./listen-page')

const wordNumbered = (id: number) => ({ id, headword: `word-${id}`, track: id, audio: { start: 0, end: 1 }, pronunciations: [], senses: [{ partOfSpeech: 'n.', meaning: `字${id}` }], examples: [] })

function open(ids: number[], entry: string | { pathname: string; state: object } = '/practice/recent/listen') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
  queryClient.setQueryData(['learned'], { today: '2026-03-10', days: [{ date: '2026-03-09', words: ids.map(wordNumbered) }], lookalikes: [], oftenForgotten: [], forgottenLately: [] })
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/today" element={<Link to="/practice/recent/listen" state={{ from: 'today', plays: true }}>聽</Link>} />
          <Route path="/practice/:words/listen" element={<ListenPage />} />
          <Route path="*" element={null} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  localStorage.clear()
  played.length = 0
  stored.clear()
})
afterEach(cleanup)

test('a playlist that was only looked at starts with the words learned since', async () => {
  open([1, 2])
  expect(await screen.findByRole('heading', { name: 'word-1' })).toBeInTheDocument()
  cleanup()
  open([3, 1, 2])
  expect(await screen.findByRole('heading', { name: 'word-3' })).toBeInTheDocument()
})

test('a playlist chosen to be heard starts at once, but not when the page is loaded again', async () => {
  open([1, 2], '/today')
  await userEvent.click(screen.getByRole('link', { name: '聽' }))
  expect(await screen.findByRole('heading', { name: 'word-1' })).toBeInTheDocument()
  expect(played.map(({ track }) => track)).toEqual([1])
  cleanup()
  played.length = 0
  open([1, 2], { pathname: '/practice/recent/listen', state: { plays: true } })
  expect(await screen.findByRole('heading', { name: 'word-1' })).toBeInTheDocument()
  expect(played).toEqual([])
})

test('on a later day the playlist starts over, but can go on from where it was', async () => {
  keep('listening', { chosen: 'recent', wordId: 2 }, '2020-01-01')
  open([3, 1, 2])
  expect(await screen.findByRole('heading', { name: 'word-3' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '接著上次聽到的第 3 個播放' }))
  expect(screen.getByRole('heading', { name: 'word-2' })).toBeInTheDocument()
  expect(played.map(({ track }) => track)).toEqual([2])
  expect(screen.queryByRole('button', { name: /接著上次/ })).not.toBeInTheDocument()
})

test('without the site, words whose sound is not on the device are skipped', async () => {
  stored.add(4)
  open([1, 2, 3, 4, 5])
  await userEvent.click(await screen.findByRole('button', { name: '播放' }))
  await act(async () => played[0].onUnreachable())
  expect(await screen.findByRole('heading', { name: 'word-4' })).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('跳過了 3 個還沒存在這台裝置的單字')
  act(() => played[1].onEnded())
  await act(async () => played[2].onUnreachable())
  expect(screen.getByRole('heading', { name: 'word-5' })).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('都還沒存在這台裝置')
  expect(played.map(({ track }) => track)).toEqual([1, 4, 5])
})
