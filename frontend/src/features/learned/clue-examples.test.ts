import { expect, test } from 'vitest'
import { word } from '@/app/app-test-kit'
import type { StudiedWord } from '@/features/book/api'
import { aroundGap, clueExamples } from './clue-examples'

const studied = (id: number, headword: string, meaning: string, more: object = {}) => ({ ...word, id, headword, senses: [{ partOfSpeech: '名', meaning }], parts: null, examples: [], status: 'learning', known: false, dueInDays: 1, ...more }) as StudiedWord

test('a sentence is cut down to the words around its gap', () => {
  expect(aroundGap({ text: 'We walked to an old harbor, then went home.', focus: ['harbor'] })).toEqual(['…', 'an', 'old', null, ',', 'then', '…'])
  expect(aroundGap({ text: 'It is a harbor.', focus: ['harbor'] })).toEqual(['…', 'is', 'a(n)', null, '.'])
  expect(aroundGap({ text: 'They gave it up.', focus: ['gave', 'up'] })).toEqual(['They', null, 'it', null, '…'])
  expect(aroundGap({ text: 'Nothing is marked.', focus: null })).toBeNull()
  expect(aroundGap(null)).toBeNull()
})

test('the words asked last give the spelling and the meaning, each from another word', () => {
  const { spelling, meaning } = clueExamples([studied(1, 'map', '圖'), studied(2, 'cup', '杯'), studied(3, 'lantern', '燈籠'), studied(4, 'orchard', '果園；果樹')])
  expect([spelling, meaning]).toEqual(['lantern', '果園'])
})

test('a word whose spelling is shown is not the one hidden in a sentence', () => {
  const sentence = (headword: string) => ({ examples: [{ text: `A ${headword} is here.`, translation: '', focus: [headword], audio: null }] })
  const words = [studied(1, 'telescope', '望遠鏡', sentence('telescope')), studied(2, 'cup', '杯'), studied(3, 'map', '地圖', sentence('map')), studied(4, 'orchard', '果園')]
  const { spelling, sentence: shown } = clueExamples(words)
  expect(spelling).toBe('map')
  expect(shown).toEqual(['A(n)', null, 'is', 'here.'])
})

test('a set too small to hide an answer is drawn with plain examples', () => {
  const drawn = JSON.stringify(clueExamples([studied(1, 'lantern', '燈籠', { newSentence: { text: 'A lantern glows.', translation: '', focus: ['lantern'] } })]))
  expect(drawn).not.toMatch(/lantern|燈籠|glows/)
  const relatedTo = { headword: 'light', senses: [], relation: 'synonym', example: null, parts: null }
  expect(clueExamples([studied(1, 'lantern', '燈籠', { relatedTo })]).origin).toBe('happy')
  expect(clueExamples([studied(1, 're-', '再', { listedAffix: {} })]).spelling).toBe('re-')
})
