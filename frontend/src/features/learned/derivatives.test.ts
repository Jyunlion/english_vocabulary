import { expect, test } from 'vitest'
import type { StudiedWord } from '@/features/book/api'
import type { Related } from '@/lib/book'
import { derivativesOf } from './derivatives'

function word(id: number, headword: string, related: Related[] | null) {
  return { id, headword, senses: [{ partOfSpeech: '動', meaning: `意思${id}` }], related } as StudiedWord
}

function derivative(term: string, partOfSpeech: string, meaning: string): Related {
  return { relation: 'derivative', term, partOfSpeech, meaning }
}

test('each derivative is asked once, with all its meanings and the word it comes from', () => {
  const words = [
    word(1, 'refill', [derivative('refillable', '形', '可補充的'), derivative('refillable', '名', '可補充的東西'), { relation: 'synonym', term: 'top up', partOfSpeech: '', meaning: '' }]),
    word(2, 'refit', [derivative('refitting', '名', '整修'), derivative('refillable', '形', '可補充的')]),
    word(3, 'remake', null),
  ]
  const derivatives = derivativesOf(words)
  expect(derivatives.map(({ headword }) => headword).sort()).toEqual(['refillable', 'refitting'])
  expect(derivatives.find(({ headword }) => headword === 'refitting')?.derivedFrom?.headword).toBe('refit')
  expect(new Set(derivatives.map(({ id }) => id)).size).toBe(2)
  expect(derivativesOf(words.slice(0, 1))[0].senses).toHaveLength(2)
})

test('a derivative that is itself one of the words is not asked again', () => {
  expect(derivativesOf([word(1, 'refill', [derivative('refit', '名', '整修')]), word(2, 'refit', null)])).toEqual([])
})
