import { expect, test } from 'vitest'
import { sentences } from './use-read-aloud'

test('a paragraph is read sentence by sentence without losing any text', () => {
  const paragraph = 'Dr. Lin saw it rise 0.74 degrees. “Stop!” she said. “Did it work?” Nobody knew (yet).'
  expect(sentences(paragraph)).toEqual(['Dr. Lin saw it rise 0.74 degrees.', '“Stop!” she said.', '“Did it work?”', 'Nobody knew (yet).'])
})
