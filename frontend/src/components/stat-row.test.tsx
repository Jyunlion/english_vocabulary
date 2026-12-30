import { render } from '@testing-library/react'
import { expect, test } from 'vitest'
import { StatRow } from './stat-row'

test.each([
  [1, '6'],
  [2, '3 3'],
  [3, '2 2 2'],
  [4, '3 3 3 3'],
  [5, '2 2 2 3 3'],
  [6, '2 2 2 2 2 2'],
  [7, '2 2 2 3 3 3 3'],
])('%i figures fill their rows and none is left alone', (total, spans) => {
  const figures = Array.from({ length: total }, (_, index) => ({ count: index, name: `第 ${index + 1} 項` }))
  const { container } = render(<StatRow fillsRows spoken="" figures={figures} />)
  expect([...container.querySelectorAll('li')].map(({ className }) => /col-span-(\d)/.exec(className)?.[1]).join(' ')).toBe(spans)
})
