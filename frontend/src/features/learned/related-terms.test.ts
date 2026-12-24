import { expect, test } from 'vitest'
import type { StudiedWord } from '@/features/book/api'
import type { Related } from '@/lib/book'
import { relatedTermsOf } from './related-terms'

function word(id: number, headword: string, related: Related[] | null) {
  return { id, headword, senses: [{ partOfSpeech: '動', meaning: `意思${id}` }], related } as StudiedWord
}

function derivative(term: string, partOfSpeech: string, meaning: string): Related {
  return { relation: 'derivative', term, partOfSpeech, meaning }
}

test('each term with a meaning is asked once, with all its meanings and the word it comes from', () => {
  const words = [
    word(1, 'refill', [derivative('refillable', '形', '可補充的'), derivative('refillable', '名', '可補充的東西'), { relation: 'synonym', term: 'top up', partOfSpeech: '', meaning: '' }]),
    word(2, 'refit', [derivative('refitting', '名', '整修'), derivative('refillable', '形', '可補充的')]),
    word(3, 'remake', null),
  ]
  const terms = relatedTermsOf(words)
  expect(terms.map(({ headword }) => headword).sort()).toEqual(['refillable', 'refitting'])
  expect(terms.find(({ headword }) => headword === 'refitting')?.relatedTo?.headword).toBe('refit')
  expect(new Set(terms.map(({ id }) => id)).size).toBe(2)
  expect(relatedTermsOf(words.slice(0, 1))[0].senses).toHaveLength(2)
})

test('a derivative that is itself one of the words is not asked again', () => {
  expect(relatedTermsOf([word(1, 'refill', [derivative('refit', '名', '整修')]), word(2, 'refit', null)])).toEqual([])
})

test('synonyms are asked once their meaning is known', () => {
  const synonym: Related = { relation: 'synonym', term: 'top up', partOfSpeech: '', meaning: '加滿' }
  const [term] = relatedTermsOf([word(1, 'refill', [synonym])])
  expect(term).toMatchObject({ headword: 'top up', relatedTo: { headword: 'refill', relation: 'synonym' } })
})

test('a derivative does not borrow the preposition of the word it comes from', () => {
  const pattern = { phrase: 'refill with', meaning: '用……裝滿', text: 'Refill it with ink.', translation: '用墨水裝滿它。', focus: ['with'], wrong: ['of', 'at', 'to'] }
  const [term] = relatedTermsOf([{ ...word(1, 'refill', [derivative('refillable', '形', '可補充的')]), pattern }])
  expect(term.pattern).toBeNull()
})

test('a derivative does not borrow the near synonyms of the word it comes from', () => {
  const nearSynonym = { difference: '再裝滿', text: 'Refill the pen.', translation: '把筆裝滿。', focus: ['refill'], others: [] }
  const [term] = relatedTermsOf([{ ...word(1, 'refill', [derivative('refillable', '形', '可補充的')]), nearSynonym }])
  expect(term.nearSynonym).toBeNull()
})
