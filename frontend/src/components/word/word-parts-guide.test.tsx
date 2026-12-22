import { cleanup, render, screen } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { WordPartsGuide } from './word-parts-guide'

beforeEach(() => {
  cleanup()
  localStorage.clear()
})

const isOpen = () => screen.getByRole('group').hasAttribute('open')

test('the guide opens by itself only the first time', () => {
  const first = render(<WordPartsGuide opens="first-time" />)
  expect(isOpen()).toBe(true)
  first.unmount()
  render(<WordPartsGuide opens="first-time" />)
  expect(isOpen()).toBe(false)
})

test('looking at the guide elsewhere does not count as the first time', () => {
  render(<WordPartsGuide />).unmount()
  render(<WordPartsGuide opens="first-time" />)
  expect(isOpen()).toBe(true)
})
