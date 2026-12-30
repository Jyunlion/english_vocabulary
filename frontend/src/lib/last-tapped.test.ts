import { afterEach, expect, test, vi } from 'vitest'
import { keepTappedAbove } from './last-tapped'

const scrollBy = vi.fn()

function boxed(top: number, bottom: number) {
  const box = { top, bottom }
  const element = document.body.appendChild(document.createElement('span'))
  element.getBoundingClientRect = () => box as DOMRect
  return { element, box }
}

vi.stubGlobal('scrollBy', scrollBy)

afterEach(() => {
  vi.useRealTimers()
  scrollBy.mockClear()
})

test('a tapped word that would be covered moves above the panel, and one in sight stays', () => {
  const panel = boxed(300, 600)
  boxed(100, 120).element.click()
  keepTappedAbove(panel.element)()
  expect(scrollBy).not.toHaveBeenCalled()
  boxed(480, 500).element.click()
  keepTappedAbove(panel.element)()
  expect(scrollBy).toHaveBeenCalledWith(0, 224)
})

test('opening more of the panel later keeps the word in sight, unless the reader had scrolled away from it', () => {
  vi.useFakeTimers()
  const panel = boxed(500, 768)
  const word = boxed(400, 420)
  word.element.click()
  const keep = keepTappedAbove(panel.element)
  keep()
  vi.advanceTimersByTime(5000)
  panel.element.click()
  panel.box.top = 350
  keep()
  expect(scrollBy).toHaveBeenCalledExactlyOnceWith(0, 94)
  word.box.bottom = 1500
  panel.box.top = 300
  keep()
  expect(scrollBy).toHaveBeenCalledOnce()
})
