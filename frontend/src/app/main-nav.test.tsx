import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router'
import { afterEach, expect, test } from 'vitest'
import { MainNav } from './main-nav'

afterEach(cleanup)

test('the four places are always one tap away, and the current one is marked', () => {
  render(
    <MemoryRouter initialEntries={['/learned']}>
      <MainNav />
    </MemoryRouter>,
  )
  expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/', '/book', '/learned', '/calendar'])
  expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName('練習')
})

test('going back marks the place that is shown again', async () => {
  const router = createMemoryRouter([{ path: '*', element: <MainNav /> }], { initialEntries: ['/'] })
  render(<RouterProvider router={router} />)
  await userEvent.click(screen.getByRole('link', { name: '全書' }))
  expect(screen.getByRole('link', { name: '全書' })).toHaveClass('font-bold')
  await act(() => router.navigate(-1))
  expect(screen.getByRole('link', { name: '今天' })).toHaveClass('font-bold')
  expect(screen.getByRole('link', { name: '全書' })).not.toHaveClass('font-bold')
})
