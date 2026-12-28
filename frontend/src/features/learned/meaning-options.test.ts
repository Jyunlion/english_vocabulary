import { expect, test } from 'vitest'
import type { StudiedWord } from '@/features/book/api'
import { withMeaningOptions, withOtherOptions } from './meaning-options'

function word(id: number, headword: string, meaning: string, partOfSpeech = '名', looksLike?: string) {
  return { id, headword, senses: [{ partOfSpeech, meaning }], looksLike } as StudiedWord & { looksLike?: string }
}

const pool = [word(2, 'lamp', '燈'), word(3, 'river', '河流'), word(4, 'chair', '椅子'), word(5, 'spoon', '湯匙')]

function termsFor(words: ReturnType<typeof word>[], others = pool) {
  return withMeaningOptions(words, others)[0].options?.map(({ term }) => term)
}

test('a word is offered with three wrong meanings', () => {
  const [asked] = withMeaningOptions([word(1, 'pen', '筆')], pool)
  expect(asked.options).toHaveLength(4)
  expect(asked.options![0]).toEqual({ term: 'pen', meaning: '筆' })
})

test('the words it is mistaken for are always among the wrong ones', () => {
  for (let times = 0; times < 20; times += 1) expect(termsFor([word(1, 'rover', '漫遊者', '名', 'river')])).toContain('river')
})

test('a word it is mistaken for is offered even when the meanings share a letter, unless both are right', () => {
  const others = [...pool, word(6, 'maximum', '最大量'), word(7, 'inverse', '相反的')]
  expect(termsFor([word(1, 'minimum', '最小量', '名', 'maximum')], others)).toContain('maximum')
  expect(termsFor([word(1, 'reverse', '顛倒；相反', '名', 'inverse')], others)).not.toContain('inverse')
})

test('a meaning that would also be right is never a wrong one', () => {
  const others = [...pool, word(6, 'brook', '小河')]
  for (let times = 0; times < 20; times += 1) expect(termsFor([word(1, 'stream', '溪河')], others)).not.toEqual(expect.arrayContaining(['river']))
  for (let times = 0; times < 20; times += 1) expect(termsFor([word(1, 'stream', '溪河')], others)).not.toEqual(expect.arrayContaining(['brook']))
})

test('too few words to choose from leaves the question out', () => {
  expect(termsFor([word(1, 'pen', '筆')], pool.slice(0, 2))).toBeUndefined()
})

test('two wrong ones do not mean nearly the same, unless there is nothing else', () => {
  const alike = [word(6, 'mark', '記號'), word(7, 'sign', '刺；記號')]
  for (let times = 0; times < 20; times += 1) expect(termsFor([word(1, 'pen', '筆')], [...pool, ...alike])).not.toEqual(expect.arrayContaining(['mark', 'sign']))
  expect(termsFor([word(1, 'pen', '筆')], [pool[0], ...alike])).toHaveLength(4)
})

test('a question asked again gets wrong ones chosen anew', () => {
  const [asked] = withMeaningOptions([word(1, 'pen', '筆')], pool.slice(0, 3))
  expect(withOtherOptions(asked, [pool[3], ...pool.slice(0, 2)]).options!.map(({ term }) => term).toSorted()).toEqual(['lamp', 'pen', 'river', 'spoon'])
  expect(withOtherOptions(asked, [])).toBe(asked)
})

test('a related term asked again gets the other set of wrong ones', () => {
  const options = [{ term: 'vacancy', meaning: '空缺' }]
  const nextOptions = [{ term: 'vacancy', meaning: '空缺' }, { term: 'infancy', meaning: '嬰兒期' }]
  const related = { ...word(-1, 'vacancy', '空缺'), relatedTo: { headword: 'vacant' }, options, nextOptions } as unknown as StudiedWord
  expect(withOtherOptions(related, pool)).toMatchObject({ options: nextOptions, nextOptions: options })
  const withoutNext = { ...related, nextOptions: undefined }
  expect(withOtherOptions(withoutNext, pool)).toBe(withoutNext)
})

test('wrong options share every part of speech when there are enough, and at least two are spelled alike', () => {
  const both = { ...word(9, 'proverse', '石頭'), senses: [{ partOfSpeech: '名', meaning: '石頭' }, { partOfSpeech: '動', meaning: '滾動' }] } as StudiedWord
  const pool = [both, word(2, 'progress', '前進'), word(3, 'prologue', '開場'), word(4, 'protract', '拉長'), word(5, 'lamp', '檯燈'), word(6, 'spoon', '湯匙')]
  for (let times = 0; times < 20; times += 1) {
    const [{ options = [] }] = withMeaningOptions([word(1, 'province', '省份')], pool)
    const wrong = options.slice(1).map(({ term }) => term)
    expect(wrong).not.toContain('proverse')
    expect(wrong.filter((term) => term.startsWith('pro')).length).toBeGreaterThanOrEqual(2)
  }
})

test('a word that means nearly the same is not a wrong option even when the translations look different', () => {
  const nearSynonym = { difference: '', others: [{ headword: 'lamp', meaning: '燈', difference: '' }] }
  const asked = { ...word(1, 'beacon', '烽火'), nearSynonym } as unknown as StudiedWord
  for (let times = 0; times < 20; times += 1) expect(termsFor([asked])).not.toContain('lamp')
})
