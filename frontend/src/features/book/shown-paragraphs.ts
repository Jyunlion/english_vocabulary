import type { Reading } from './api'
import { blocksOf, sheetsOf, type Block, type Genre, type Shape } from './genre'
import { hasRecap } from './stories'

type Source = Pick<Reading, 'translation' | 'own' | 'paragraphs'>
type Shown = { number?: number; part?: string }

const numerals = '一 二 三 四 五 六 七 八 九 十 十一 十二 十三 十四 十五 十六 十七 十八 十九 二十'.split(' ')
const numeral = '[一二三四五六七八九十]+|\\d+'
const namedParagraphs = new RegExp(`第(\\s*)((?:${numeral})(?:、(?:${numeral}))*)(\\s*)段(?!路|旅|行程|時間|錄音|影片|對話|感情|關係)`, 'g')

function isHeader({ greeting, body, closing }: Shape) {
  return !greeting && !body && !closing
}

function shownIn({ shapes }: Block, genre: Genre, number: number): Shown[] {
  return shapes.map((shape) => {
    if (isHeader(shape)) return { part: genre === 'letter' ? '信頭' : '開頭' }
    if (shapes.length === 1) return { number }
    if (shape.closing) return { number, part: '署名' }
    return { number, ...(!shape.body && { part: '稱呼' }) }
  })
}

function shownParagraphs(reading: Source): Shown[] {
  let count = 0
  return sheetsOf(reading).flatMap((sheet) =>
    blocksOf(sheet).flatMap((block) => {
      if (!block.shapes.every(isHeader)) count += 1
      return shownIn(block, sheet.genre, count)
    }),
  )
}

export function paragraphNames(reading: Source) {
  const startsWithRecap = reading.paragraphs.length > 1 && hasRecap(reading.paragraphs[0])
  return shownParagraphs(reading).map(({ number, part }, index) => (startsWithRecap && index === 0 ? '前情提要' : (part ?? `第 ${number} 段`)))
}

function valueOf(written: string) {
  return numerals.includes(written) ? numerals.indexOf(written) + 1 : Number(written)
}

function renumbered(explanation: string, paragraph: number, shown: Shown[]) {
  const named = [...explanation.matchAll(namedParagraphs)].flatMap(([, , list]) => list.split('、').map(valueOf))
  if (!named.includes(paragraph) && named.includes(shown[paragraph - 1]?.number ?? 0)) return explanation
  return explanation.replace(namedParagraphs, (whole, before: string, list: string, after: string) => {
    const written = list.split('、')
    const found = written.map((number) => shown[valueOf(number) - 1])
    if (found.length === 1 && found[0] && found[0].number === undefined) return found[0].part ?? whole
    if (found.some((place) => place?.number === undefined)) return whole
    const numbers = written.map((number, index) => (numerals.includes(number) ? numerals[found[index].number! - 1] : String(found[index].number)))
    return `第${before}${[...new Set(numbers)].join('、')}${after}段`
  })
}

export function withShownParagraphs(reading: Reading): Reading {
  const { questions = [], gaps = [] } = reading
  if (questions.length + gaps.length === 0) return reading
  const shown = shownParagraphs(reading)
  if (shown.every(({ number }, index) => number === index + 1)) return reading
  const explain = <T extends { paragraph: number; explanation: string }>(asked: T): T => ({ ...asked, explanation: renumbered(asked.explanation, asked.paragraph, shown) })
  return { ...reading, questions: questions.map(explain), gaps: gaps.map(explain) }
}
