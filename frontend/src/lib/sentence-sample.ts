import type { Marked } from './book'

const wordsBefore = 3

export function sampleAround({ text, focus }: Marked) {
  const line = text.replace(/\s+/g, ' ')
  const start = Math.min(...(focus ?? []).map((word) => line.indexOf(word)).filter((index) => index >= 0))
  if (!Number.isFinite(start)) return line
  const before = line.slice(0, start).split(/(?<= )/)
  if (before.length <= wordsBefore + 1) return line
  return `…${before.slice(-wordsBefore).join('')}${line.slice(start)}`
}
