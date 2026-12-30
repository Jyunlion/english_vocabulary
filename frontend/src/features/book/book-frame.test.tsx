import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test } from 'vitest'
import type { SectionProgress } from './api'
import { MapFrame } from './book-frame'

afterEach(cleanup)

const section = (id: number, part: number, learnedCount: number) => ({ id, part, group: `表示第 ${id} 類的字根`, wordCount: 4, learnedCount, firmCount: 0 }) as SectionProgress

function draw(sections?: SectionProgress[]) {
  render(
    <MemoryRouter>
      <MapFrame sections={sections} />
    </MemoryRouter>,
  )
}

test('the frame opens the part being studied', () => {
  draw([section(1, 1, 4), section(2, 2, 1), section(3, 3, 0)])
  expect(['Part 1', 'Part 2', 'Part 3'].map((name) => screen.getByText(name).closest('[data-part]')?.getAttribute('data-part'))).toEqual(['folded', 'open', 'folded'])
})

test('no part is drawn before it is known which one is open', () => {
  draw()
  expect(screen.queryByText(/^Part/)).not.toBeInTheDocument()
})
