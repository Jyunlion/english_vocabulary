import { expect, test } from 'vitest'
import type { ListedAffix } from '@/features/book/api'
import { affixQuestions, affixRound } from './affix-practice'
import { meansAlike } from './affix-likeness'

function listed(affix: string, translation: string, variants: string[] = [], timesForgotten = 0) {
  return { affix, translation, variants, timesForgotten, meaning: '', isWaiting: true } as unknown as ListedAffix
}

test('a spelling shared by two roots is pointed out on both', () => {
  const questions = affixQuestions([listed('fund', '倒，熔化', ['fus']), listed('found', '底部', ['fund']), listed('port', '帶')])
  expect(questions.map(({ listedAffix }) => listedAffix!.sameSpelling)).toEqual([
    [{ spelling: 'fund', affix: 'found', meaning: '底部' }],
    [{ spelling: 'fund', affix: 'fund', meaning: '倒，熔化' }],
    [],
  ])
})

test('a round starts with the ones forgotten most and has at most 20', () => {
  const affixes = Array.from({ length: 25 }, (_, index) => listed(`root${index}`, '意思', [], index))
  const round = affixRound(affixes)
  expect(round).toHaveLength(20)
  expect(round[0].headword).toBe('root24')
})

test.each([
  ['向下', '在下面；之後', true],
  ['兩邊；周圍', '二', true],
  ['沒有', '不', true],
  ['向外', '離開', true],
  ['不', '中間', false],
])('%s and %s mean alike: %s', (a, b, expected) => {
  expect(meansAlike(listed('a-', a), listed('b-', b))).toBe(expected)
})
