import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

type Spoken = { text: string; rate: number; onstart?: () => void; onend?: () => void }

const { spoken, cancel, release, requestLock } = vi.hoisted(() => {
  const spoken: Spoken[] = []
  const cancel = vi.fn(() => spoken.splice(0))
  const release = vi.fn()
  const requestLock = vi.fn(async () => ({ release }))
  Object.assign(window, {
    speechSynthesis: { speak: (utterance: Spoken) => spoken.push(utterance), cancel },
    SpeechSynthesisUtterance: class {
      text: string
      constructor(text: string) {
        this.text = text
      }
    },
  })
  Object.defineProperty(navigator, 'wakeLock', { value: { request: requestLock } })
  return { spoken, cancel, release, requestLock }
})

const { ListeningPage } = await import('./listening-page')
const { QuestionsPage } = await import('@/features/learned/questions-page')

const pastDoubleTap = () => new Promise((resolve) => setTimeout(resolve, 450))

const story = {
  id: 3,
  title: 'A Blue Pen',
  translation: '一枝藍色的筆',
  paragraphs: [
    { text: 'My pen is blue. I like it.', translation: '我的筆是藍色的。我喜歡它。', focus: [] },
    { text: 'It fell under the desk.', translation: '它掉到書桌下。', focus: [] },
  ],
  questions: [{ question: 'What color is the pen?', answer: 'Blue', distractors: ['Red', 'Green', 'Black'], paragraph: 1, explanation: '第一段說筆是藍色的。' }],
  finished: true,
}

function open(path: string, state?: { from: string }, reading: object = story) {
  window.scrollTo = vi.fn() as typeof window.scrollTo
  Element.prototype.scrollIntoView = vi.fn<typeof Element.prototype.scrollIntoView>()
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
  queryClient.setQueryData(['readings', '3'], reading)
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[{ pathname: path, state }]}>
        <Routes>
          <Route path="/readings/:readingId/listening" element={<ListeningPage />} />
          <Route path="/readings/:readingId/questions" element={<QuestionsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => open('/readings/3/listening'))

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.clearAllMocks()
})

test('a story can be heard without seeing it, slower, and with the screen kept on', async () => {
  expect(screen.queryByText(/My pen is blue/)).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '從頭聽' }))
  expect(spoken.map(({ text }) => text)).toEqual(['My pen is blue.', 'I like it.', 'It fell under the desk.'])
  expect(requestLock).toHaveBeenCalledOnce()
  act(() => spoken[2].onstart?.())
  expect(screen.getByText('正在念').parentElement).toHaveTextContent('第 2 段')
  act(() => spoken[2].onend?.())
  expect(screen.getByRole('button', { name: '從頭聽' })).toBeInTheDocument()
  expect(release).toHaveBeenCalledOnce()
  await userEvent.click(screen.getByRole('radio', { name: '慢一點' }))
  expect(spoken).toEqual([])
  await userEvent.click(screen.getByRole('button', { name: '聽這段，第 2 段' }))
  expect(spoken).toMatchObject([{ text: 'It fell under the desk.', rate: 0.7 }])
  await userEvent.click(screen.getByRole('button', { name: '看文字，第 1 段' }))
  expect(screen.getByText(/My pen is blue/)).toBeInTheDocument()
  expect(screen.queryByText(/It fell under/)).not.toBeInTheDocument()
})

test('hearing the story comes first, then the questions do', async () => {
  const [hear, answer] = [() => screen.getByRole('button', { name: '從頭聽' }), () => screen.getByRole('link', { name: '聽完了，做 1 題' })]
  expect(hear()).toHaveAttribute('data-variant', 'default')
  expect(answer()).toHaveAttribute('data-variant', 'outline')
  await userEvent.click(hear())
  expect(answer()).toHaveAttribute('data-variant', 'outline')
  act(() => spoken[2].onstart?.())
  act(() => spoken[2].onend?.())
  expect(hear()).toHaveAttribute('data-variant', 'outline')
  expect(answer()).toHaveAttribute('data-variant', 'default')
})

test('the questions after listening lead back to listening, not to the text', async () => {
  await userEvent.click(screen.getByRole('button', { name: '從頭聽' }))
  await userEvent.click(screen.getByRole('link', { name: '聽完了，做 1 題' }))
  expect(cancel).toHaveBeenCalled()
  expect(screen.getByRole('heading', { name: 'What color is the pen?' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: '再聽一次' }))
  expect(screen.getByRole('button', { name: '從頭聽' })).toBeInTheDocument()
})

test('listening goes on from the paragraph where it stopped, even after leaving, and stays slow', async () => {
  await userEvent.click(screen.getByRole('button', { name: '從頭聽' }))
  act(() => spoken[2].onstart?.())
  await userEvent.click(screen.getByRole('radio', { name: '慢一點' }))
  expect(spoken).toMatchObject([{ text: 'It fell under the desk.', rate: 0.7 }])
  await userEvent.click(screen.getByRole('button', { name: '停止' }))
  expect(screen.getByRole('button', { name: '從頭聽' })).toBeInTheDocument()
  cleanup()
  open('/readings/3/listening')
  await userEvent.click(screen.getByRole('button', { name: '從第 2 段接著聽' }))
  expect(spoken).toMatchObject([{ text: 'It fell under the desk.', rate: 0.7 }])
  act(() => spoken[0].onend?.())
  expect(screen.queryByRole('button', { name: /接著聽/ })).not.toBeInTheDocument()
})

test('questions begun by ear stay by ear from today, and what was missed can be heard again', async () => {
  await userEvent.click(screen.getByRole('link', { name: '聽完了，做 1 題' }))
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: /Red/ }))
  await userEvent.click(screen.getByRole('button', { name: '再聽這一段' }))
  expect(spoken.map(({ text }) => text)).toEqual(['My pen is blue.', 'I like it.'])
  cleanup()
  open('/readings/3/questions', { from: 'today' })
  expect(screen.getByRole('link', { name: '再聽一次' })).toBeInTheDocument()
  await pastDoubleTap()
  await userEvent.click(screen.getByRole('button', { name: '看結果' }))
  expect(screen.getByRole('button', { name: '再聽這一段' })).toBeInTheDocument()
  expect(screen.getByText('看原文這一段')).toBeInTheDocument()
  cleanup()
  open('/readings/3/questions', { from: 'reading' })
  expect(screen.queryByRole('button', { name: '再聽這一段' })).not.toBeInTheDocument()
})

test('a dialogue shows who speaks and how long each line is, without its words', async () => {
  cleanup()
  const texts = ['Mia: Did the blue lamp and the small table arrive at the shop this morning?', 'Ben: Not yet.', 'Mia: Call them.']
  open('/readings/3/listening', undefined, { ...story, translation: '等一盞燈（對話）', paragraphs: texts.map((text) => ({ text, translation: '', focus: [] })) })
  const lines = screen.getAllByRole('listitem')
  expect(lines.map((line) => line.querySelector('p')!.textContent)).toEqual(['Mia第 1 段', 'Ben第 2 段', 'Mia第 3 段'])
  const [long, short] = lines.map((line) => Number(line.querySelector('[data-bars]')!.getAttribute('data-bars')))
  expect(long).toBeGreaterThan(short * 3)
  expect(document.body).not.toHaveTextContent(/lamp|Not yet/)
  await userEvent.click(screen.getByRole('button', { name: '聽這段，第 2 段' }))
  expect(screen.getByText('正在念').parentElement).toHaveTextContent('Ben第 2 段正在念')
})
