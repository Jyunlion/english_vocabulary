import { expect, test } from 'vitest'
import { busyAmount, shadeOf } from './day-shade'

function day(learned: number, more = {}) {
  return { date: '2026-03-01', learned, reviewed: 0, ...more }
}

test('a day is shaded by how much was done, compared with a busy day', () => {
  expect([0, 10, 19, 20, 30, 39, 40, 90].map((learned) => shadeOf(day(learned), 40))).toEqual([1, 1, 1, 2, 3, 3, 4, 4])
  expect(shadeOf(day(5, { reviewed: 5, practiced: 10, read: 1 }), 40)).toBe(3)
})

test('words picked as already known do not make a day look busy', () => {
  expect(shadeOf(day(0, { known: 200 }), 40)).toBe(1)
  expect(shadeOf(day(0, { known: 200 }), busyAmount([day(0, { known: 200 })]))).toBe(1)
})

test('one very long day does not make the others look idle', () => {
  const days = [...Array.from({ length: 19 }, () => day(40)), day(900)]
  expect(busyAmount(days)).toBe(40)
  expect(busyAmount([])).toBe(0)
})
