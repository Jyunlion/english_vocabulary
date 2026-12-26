import { expect, test } from 'vitest'
import { commonWordsMeaning } from './common-words'

const glosses = {
  surgeon: '外科醫生',
  doctor: '醫生',
  meet: '遇見；開會',
  met: '遇見；開會（meet 的過去式）',
  fridge: '冰箱',
  refrigerator: '冰箱',
  ice: '冰',
  inflation: '通貨膨脹',
}

test('common words are found by their Chinese meaning, the closest first', () => {
  expect(commonWordsMeaning(glosses, '醫生')).toEqual(['doctor', 'surgeon'])
  expect(commonWordsMeaning(glosses, ' 冰箱 ')).toEqual(['fridge', 'refrigerator'])
  expect(commonWordsMeaning(glosses, '醫院')).toEqual([])
})

test('a shortened Chinese name finds the word for the full one', () => {
  expect(commonWordsMeaning(glosses, '通膨')).toEqual(['inflation'])
  expect(commonWordsMeaning(glosses, '通冰')).toEqual([])
})

test('changed forms and single characters are left out', () => {
  expect(commonWordsMeaning(glosses, '開會')).toEqual(['meet'])
  expect(commonWordsMeaning(glosses, '冰')).toEqual([])
  expect(commonWordsMeaning(glosses, 'ice')).toEqual([])
})
