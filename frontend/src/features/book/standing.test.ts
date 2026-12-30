import { expect, test } from 'vitest'
import { nextReviewText, standingLabel, standingShape } from './standing'

test('a word marked as known is labelled until it is confirmed', () => {
  expect(standingLabel({ status: 'learning', known: true, dueInDays: 16 })).toBe('早就會')
  expect(standingLabel({ status: 'firm', known: true, dueInDays: 90 })).toBe('記牢了')
  expect(standingLabel({ status: 'learning', known: false, dueInDays: 4 })).toBe('還在複習')
})

test('the next review is told in days or months', () => {
  const after = (dueInDays: number | null) => nextReviewText({ status: 'learning', known: false, dueInDays })
  expect(after(null)).toBeNull()
  expect(after(0)).toBe('今天會考你這個單字。')
  expect(after(1)).toBe('明天會考你這個單字。')
  expect(after(16)).toBe('16 天後會再考你。')
  expect(after(120)).toBe('約 4 個月後會再考你。')
})

test('a word that is already in for today is told apart from one that is not', () => {
  expect(standingLabel({ status: 'new', known: false, dueInDays: 0 })).toBe('還沒回想')
  expect(standingLabel({ status: 'new', known: false, dueInDays: null })).toBe('還沒學')
  expect(standingLabel({ status: 'new', known: false, dueInDays: null, postponed: true, learnedElsewhere: true })).toBe('別頁學過了')
})

test('a list shows how far a word is with a shape, and nothing before it is learned', () => {
  const fresh = { status: 'new', known: false, dueInDays: null } as const
  expect(standingShape({ status: 'firm', known: true, dueInDays: 90 })).toBe('done')
  expect(standingShape({ status: 'learning', known: true, dueInDays: 16 })).toBe('known')
  expect(standingShape({ status: 'learning', known: false, dueInDays: 4 })).toBe('partly')
  expect(standingShape({ ...fresh, dueInDays: 0 })).toBe('partly')
  expect(standingShape({ ...fresh, postponed: true, learnedElsewhere: true })).toBe('partly')
  expect(standingShape({ ...fresh, postponed: true })).toBe('last')
  expect(standingShape(fresh)).toBe('none')
})
