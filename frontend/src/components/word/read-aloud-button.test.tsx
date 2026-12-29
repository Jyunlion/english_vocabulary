import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { ReadAloudButton } from './read-aloud-button'

const spoken = vi.hoisted(() => {
  const texts: string[] = []
  Object.assign(window, {
    speechSynthesis: { speak: ({ text }: { text: string }) => texts.push(text), cancel: () => {} },
    SpeechSynthesisUtterance: class {
      text: string
      constructor(text: string) {
        this.text = text
      }
    },
  })
  return texts
})

test('a sentence without a recording is read by the device from a speaker icon', async () => {
  const onStart = vi.fn()
  render(<ReadAloudButton text="Her pens were refillable." isIconOnly onStart={onStart} />)
  const speaker = screen.getByRole('button', { name: '聽這一句' })
  expect(speaker).toHaveTextContent('')
  await userEvent.click(speaker)
  expect(onStart).toHaveBeenCalledOnce()
  expect(spoken).toEqual(['Her pens were refillable.'])
  await userEvent.click(screen.getByRole('button', { name: '停止' }))
  expect(screen.getByRole('button', { name: '聽這一句' })).toBeInTheDocument()
})
