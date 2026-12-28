import { act, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { afterEach, expect, test, vi } from 'vitest'
import { QueryState } from './query-state'

afterEach(() => vi.useRealTimers())

test('loading that hangs can be started again', async () => {
  vi.useFakeTimers()
  const load = vi.fn<() => Promise<string>>(() => new Promise(() => undefined))
  function Page() {
    return <QueryState query={useQuery({ queryKey: ['page'], queryFn: load })}>{(text) => <p>{text}</p>}</QueryState>
  }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Page />
    </QueryClientProvider>,
  )
  await act(() => vi.advanceTimersByTimeAsync(7900))
  expect(screen.queryByRole('button', { name: '重新載入' })).toBeNull()
  await act(() => vi.advanceTimersByTimeAsync(200))
  load.mockResolvedValue('讀到了')
  await act(async () => screen.getByRole('button', { name: '重新載入' }).click())
  await act(() => vi.advanceTimersByTimeAsync(100))
  expect(load).toHaveBeenCalledTimes(2)
  expect(screen.getByText('讀到了')).toBeInTheDocument()
})
