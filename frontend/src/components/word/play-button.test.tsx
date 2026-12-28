import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import type { ClipPlayer } from '@/lib/use-clip-player'
import { PlayButton } from './play-button'

afterEach(() => vi.useRealTimers())

test('pressing again while the recording is on its way does not cancel it', () => {
  vi.useFakeTimers()
  const player: ClipPlayer = { play: vi.fn(), playAll: vi.fn(), stop: vi.fn(), playing: '1:0', loading: true, failure: null }
  const button = <PlayButton player={player} track={1} clip={{ start: 0, end: 1 }} label="播放發音" />
  const { rerender } = render(button)
  const pressed = screen.getByRole('button', { name: '播放發音' })
  expect(screen.queryByTestId('loading')).toBeNull()

  act(() => vi.advanceTimersByTime(300))
  expect(screen.getByTestId('loading')).toBeInTheDocument()
  fireEvent.click(pressed)
  expect(player.stop).not.toHaveBeenCalled()

  rerender(<PlayButton player={{ ...player, loading: false }} track={1} clip={{ start: 0, end: 1 }} label="播放發音" />)
  expect(screen.queryByTestId('loading')).toBeNull()
  fireEvent.click(pressed)
  expect(player.stop).toHaveBeenCalledOnce()
})
