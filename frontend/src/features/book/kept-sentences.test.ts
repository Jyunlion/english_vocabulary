import { expect, test } from 'vitest'
import { sentencesNamed, withWaitingSentences } from './kept-sentences'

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
