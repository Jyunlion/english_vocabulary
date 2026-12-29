import { expect, test } from 'vitest'
import { keptWordIn, newestFirst, sentencesNamed, withWaitingSentences } from './kept-sentences'

const kept = [{ id: 'a', text: 'The lamp is on.', translation: '燈亮著。', source: 'Lamps' }]

test('sentences kept or dropped without a connection are already shown that way', () => {
  const body = { text: 'It rains.', translation: '', source: 'Rain' }
  expect(withWaitingSentences(kept, [{ path: '/kept-sentences/b', method: 'PUT', body }]).map(({ id }) => id)).toEqual(['b', 'a'])
  expect(withWaitingSentences(kept, [{ path: '/kept-sentences/a', method: 'DELETE', body: undefined }])).toEqual([])
})

test('kept sentences are found by English, Chinese or where they came from', () => {
  expect(sentencesNamed(kept, 'LAMP')).toHaveLength(1)
  expect(sentencesNamed(kept, '亮著')).toHaveLength(1)
  expect(sentencesNamed(kept, 'rain')).toHaveLength(0)
  const readings = [{ title: 'Lamps', translation: '寄錯的檯燈' }]
  expect(sentencesNamed(kept, '寄錯', readings)).toHaveLength(1)
  expect(sentencesNamed(kept, '寄錯')).toHaveLength(0)
  expect(sentencesNamed(kept, 'l')).toHaveLength(0)
})

test('sentences are listed newest first, one put back returns to its place', () => {
  const at = (id: string, keptAt?: string) => ({ id, text: id, translation: '', source: '', keptAt })
  const [old, recent] = [at('old', '2026-03-01T00:00:00Z'), at('recent', '2026-03-08T00:00:00Z')]
  expect(newestFirst([old, at('waiting'), recent]).map(({ id }) => id)).toEqual(['waiting', 'recent', 'old'])
  const back = { path: '/kept-sentences/old', method: 'PUT' as const, body: old }
  expect(withWaitingSentences([recent], [back]).map(({ id }) => id)).toEqual(['recent', 'old'])
})

test('the word a sentence was kept for is found in the form it takes there', () => {
  expect(keptWordIn('Lamps were carried by a lamp seller.', 'lamp')).toEqual(['Lamps', 'lamp'])
  expect(keptWordIn('She Tops up the tank, then tops up mine.', 'tops up')).toEqual(['Tops up'])
  expect(keptWordIn('Nothing here.', 'lamp')).toEqual([])
})
