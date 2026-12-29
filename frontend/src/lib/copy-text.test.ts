import { afterEach, expect, test, vi } from 'vitest'
import { copyText } from './copy-text'

afterEach(() => vi.unstubAllGlobals())

const clipboard = (writeText: () => Promise<void>) => vi.stubGlobal('navigator', { clipboard: { writeText } })

test('text is copied by selecting it when the browser refuses the clipboard', async () => {
  const selected: string[] = []
  document.execCommand = () => {
    selected.push((document.activeElement as HTMLTextAreaElement).value)
    return true
  }
  clipboard(() => Promise.reject(new Error('refused')))
  expect(await copyText('It rains.')).toBe(true)
  expect(selected).toEqual(['It rains.'])
  expect(document.querySelector('textarea')).toBeNull()
  document.execCommand = () => false
  expect(await copyText('It rains.')).toBe(false)
  clipboard(() => Promise.resolve())
  expect(await copyText('It rains.')).toBe(true)
})
