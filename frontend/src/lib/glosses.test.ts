import { expect, test } from 'vitest'
import { dictionaryForm, meaningOf } from './glosses'

const glosses = { harbor: '港口', carry: '攜帶', stop: '停止', bake: '烘焙' }

test('changed forms share the meaning of their word', () => {
  expect(['Harbors', 'carried', 'stopped', 'baking'].map((word) => meaningOf(glosses, word))).toEqual(['港口', '攜帶', '停止', '烘焙'])
})

test('a changed form is not taken for a shorter word that only looks like it', () => {
  const known = Object.fromEntries(['hop', 'hope', 'car', 'care', 'carry', 'not', 'note', 'writ', 'write', 'fir', 'fire', 'add', 'aid', 'aide', 'stab', 'stable', 'kind', 'kindle', 'bee', 'be', 'box', 'plan', 'plane', 'visit', 'hip', 'hippie'].map((word) => [word, word]))
  const formsOf = (words: string) => words.split(' ').map((word) => dictionaryForm(known, word))
  expect(formsOf('hopes hoped hopping cares caring carries notes writing fired')).toEqual(['hope', 'hope', 'hop', 'care', 'care', 'carry', 'note', 'write', 'fire'])
  expect(formsOf('adding aided stably kindly bees boxes planes planned visited hippies')).toEqual(['add', 'aid', 'stable', 'kind', 'bee', 'box', 'plane', 'plan', 'visit', 'hippie'])
})

test('compared forms share the meaning of their word, and changed parts of speech say where they come from', () => {
  const adjectives = { ugly: '醜的', kind: '親切的', big: '大的', late: '晚的' }
  expect(['uglier', 'ugliest', 'ugliness', 'kindness', 'kindly', 'biggest', 'latest'].map((word) => meaningOf(adjectives, word))).toEqual(['醜的', '醜的', 'ugly 的名詞：醜的', 'kind 的名詞：親切的', 'kind 的副詞：親切的', '大的', '晚的'])
})

test('unknown words have no meaning', () => {
  expect(meaningOf(glosses, 'lantern')).toBeNull()
  expect(meaningOf(glosses, 'constructor')).toBeNull()
  expect(meaningOf(glosses, '')).toBeNull()
})

test('shortened forms are spelled out instead of losing their meaning', () => {
  expect(["didn't", 'Won’t', "can't"].map((word) => meaningOf(glosses, word))).toEqual([
    'did not 的縮寫，表示「不、沒有」',
    'will not 的縮寫，表示「不、沒有」',
    'can not 的縮寫，表示「不、沒有」',
  ])
  expect(["He'd", "I'll", "we're", "it's"].map((word) => meaningOf(glosses, word))).toEqual(['he would 或 he had 的縮寫', 'I will 的縮寫', 'we are 的縮寫', 'it is 或 it has 的縮寫'])
})

test('a possessive shares the meaning of its word', () => {
  expect(meaningOf(glosses, "harbor's")).toBe('港口')
})
