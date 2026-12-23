import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { recordedProblems } from '@/lib/problems'
import { CrashScreen } from './crash-screen'

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.restoreAllMocks()
})

function Broken(): never {
  throw new Error('no such word')
}

test('a page that breaks offers a way back instead of a blank screen', () => {
  vi.spyOn(console, 'error').mockReturnValue()
  render(
    <CrashScreen>
      <Broken />
    </CrashScreen>,
  )
  expect(screen.getByRole('heading', { name: '這個畫面出錯了' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '重新打開' })).toBeInTheDocument()
  expect(recordedProblems().at(-1)?.what).toContain('no such word')
})
