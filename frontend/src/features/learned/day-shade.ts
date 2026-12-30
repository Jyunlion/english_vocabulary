import type { StudiedDay } from './api'

const storyWorth = 10
const busyShare = 0.9

export const shades = ['bg-amount-1', 'bg-amount-2', 'bg-amount-3', 'bg-amount-4']

function amountOf({ learned, reviewed, practiced = 0, read = 0 }: StudiedDay) {
  return learned + reviewed + practiced + read * storyWorth
}

export function busyAmount(days: StudiedDay[]) {
  const amounts = days.map(amountOf).toSorted((a, b) => a - b)
  return amounts[Math.ceil(amounts.length * busyShare) - 1] ?? 0
}

export function shadeOf(day: StudiedDay, busy: number) {
  const share = busy > 0 ? amountOf(day) / busy : 0
  return Math.min(shades.length, Math.max(1, Math.floor(share * shades.length)))
}
