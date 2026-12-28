import { expect, test } from 'vitest'
import { afterPassingOffer, firstNotPassed, letterLead } from './practice-offers'

const offers = ['saved', 'exam', 'affixes'].map((name) => ({ name, lead: '', action: '', to: '' }))

test('passing goes through every offer once and then starts over', () => {
  const seen: (string | undefined)[] = []
  let passed: string[] = []
  for (let times = 0; times < 4; times += 1) {
    const offer = firstNotPassed(offers, passed)!
    seen.push(offer.name)
    passed = afterPassingOffer(offers, passed, offer.name)
  }
  expect(seen).toEqual(['saved', 'exam', 'affixes', 'saved'])
})

test('an offer that is gone does not leave the place empty', () => {
  expect(firstNotPassed(offers.slice(0, 1), ['saved'])?.name).toBe('saved')
  expect(firstNotPassed([], ['saved'])).toBeUndefined()
})

test('a conversation can also be heard first, a letter is only read', () => {
  expect(letterLead({ translation: '訂位（對話）', questionCount: 4, gapCount: 0 })).toBe('英文考試常考的信件、公告和對話：「訂位（對話）」，讀完可以做閱讀測驗 4 題。方便開聲音的話，打開後按「先不看，用聽的」，每個人的聲音不一樣。')
  localStorage.setItem('auto-play-pronunciation', 'on')
  expect(letterLead({ translation: '訂位（對話）', questionCount: 4, gapCount: 0 })).toBe('英文考試常考的信件、公告和對話：「訂位（對話）」，聽完可以做閱讀測驗 4 題。先不看文章，每個人的聲音不一樣。')
  localStorage.clear()
  expect(letterLead({ translation: '停水（公告）', questionCount: 0, gapCount: 0 })).toBe('英文考試常考的信件、公告和對話：「停水（公告）」。')
})
