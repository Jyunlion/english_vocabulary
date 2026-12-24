import { expect, test, vi } from 'vitest'
import { showTappedAbove } from './last-tapped'

function boxed(top: number, bottom: number) {
  const element = document.body.appendChild(document.createElement('span'))
  element.getBoundingClientRect = () => ({ top, bottom }) as DOMRect
  return element
}

test('a tapped word that would be covered moves above the panel, and one in sight stays', () => {
  const scrollBy = vi.fn()
  vi.stubGlobal('scrollBy', scrollBy)
  const panel = boxed(300, 600)
  boxed(100, 120).click()
  showTappedAbove(panel)
  expect(scrollBy).not.toHaveBeenCalled()
  boxed(480, 500).click()
  showTappedAbove(panel)
  expect(scrollBy).toHaveBeenCalledWith(0, 224)
})
