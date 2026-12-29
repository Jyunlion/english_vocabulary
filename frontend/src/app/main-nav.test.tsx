import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test } from 'vitest'
import { MainNav } from './main-nav'

test('the four places are always one tap away, and the current one is marked', () => {
  render(
    <MemoryRouter initialEntries={['/learned']}>
      <MainNav />
    </MemoryRouter>,
  )
  expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/', '/book', '/learned', '/calendar'])
  expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName('練習')
})
