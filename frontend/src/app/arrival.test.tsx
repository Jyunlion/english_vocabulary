import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { open, quizStory, replies, section, word } from './app-test-kit'

test('each page is named in the title of the browser tab', async () => {
  open('/')
  await screen.findByRole('link', { name: '開始' })
  expect(document.title).toBe('今天｜字彙')
  await userEvent.click(screen.getByRole('link', { name: '全書' }))
  await screen.findByRole('heading', { name: '全書' })
  expect(document.title).toBe('全書｜字彙')
})

test('a story and a group of words are titled with their own names, their exercises by kind', async () => {
  replies['GET /api/readings/3'] = [{ status: 200, body: quizStory }]
  const { unmount } = open('/readings/3')
  await waitFor(() => expect(document.title).toBe('A Blue Pen｜字彙'))
  unmount()
  replies['GET /api/sections/1'] = [{ status: 200, body: { ...section, words: [{ ...word, status: 'new' }] } }]
  const group = open('/book/1')
  await waitFor(() => expect(document.title).toBe('re-｜字彙'))
  group.unmount()
  open('/practice/forgotten')
  await waitFor(() => expect(document.title).toBe('常忘記的｜字彙'))
})

test('leaving an exercise puts the focus on the heading of the page, and Enter still starts from there', async () => {
  open('/study')
  await screen.findByRole('heading', { name: 'refillable' })
  await userEvent.click(screen.getByRole('link', { name: '離開，進度已保留' }))
  await screen.findByRole('navigation', { name: '主要' })
  await waitFor(() => expect(document.activeElement?.tagName).toBe('H1'))
  await userEvent.keyboard('{Enter}')
  expect(window.location.pathname).toBe('/study')
})

test('the first page opened does not move the focus', async () => {
  open('/calendar')
  await screen.findByRole('heading', { name: '學習紀錄' })
  expect(document.body).toHaveFocus()
})
