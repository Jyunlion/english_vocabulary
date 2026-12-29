import { sentences } from './use-read-aloud'

export type MatchedSentences = { texts: string[]; translation: string }

const quotes = /[“”]/g
const chineseSentence = /[^。！？]+(?:[。！？]+[」』）]*|$)/g
const speechTag = /^[^，。「」]{0,8}(?:[問說喊叫答]|寫道)/
const groupings = [
  { originals: 1, translated: 1, cost: 0 },
  { originals: 2, translated: 1, cost: 2 },
  { originals: 1, translated: 2, cost: 2 },
  { originals: 3, translated: 1, cost: 4 },
  { originals: 1, translated: 3, cost: 4 },
  { originals: 2, translated: 2, cost: 8 },
]
const signs = [
  [/[“”]/, /[「」]/],
  [/\?/, /？/],
  [/!/, /！/],
  [/^\w+: /, /^[^，。：]{1,8}：/],
]
const signCost = 1.5
const lengthSpread = 0.6

export function matchedSentences(text: string, translation: string): MatchedSentences[] {
  const originals = sentences(text)
  const translated = chineseSentences(translation)
  if (translated.length === 0) return []
  const ratio = translation.length / text.length
  const best: { cost: number; matched: MatchedSentences[] }[][] = originals.concat('').map(() => [])
  best[0][0] = { cost: 0, matched: [] }
  for (let original = 0; original <= originals.length; original++) {
    for (let chinese = 0; chinese <= translated.length; chinese++) {
      const from = best[original][chinese]
      if (!from) continue
      for (const grouping of groupings) {
        const [nextOriginal, nextChinese] = [original + grouping.originals, chinese + grouping.translated]
        if (nextOriginal > originals.length || nextChinese > translated.length) continue
        const matched = { texts: originals.slice(original, nextOriginal), translation: translated.slice(chinese, nextChinese).join('') }
        const cost = from.cost + grouping.cost + mismatch(matched, ratio)
        const known = best[nextOriginal][nextChinese]
        if (!known || cost < known.cost) best[nextOriginal][nextChinese] = { cost, matched: [...from.matched, matched] }
      }
    }
  }
  return best[originals.length][translated.length]?.matched ?? [{ texts: originals, translation }]
}

export function translatedSentences({ text, translation = '' }: { text: string; translation?: string }) {
  const matched = matchedSentences(text, translation).map(({ texts, translation }) => ({ text: texts.join(' '), translation: balanced(translation) }))
  if (matched.length === 0) return [...new Set(sentences(text))].map((text) => ({ text, translation }))
  return matched.filter((sentence, index) => matched.findIndex((other) => other.text === sentence.text) === index)
}

export function excerptWithTranslation(excerpt: string, { text, translation }: { text: string; translation: string }) {
  const isShown = (sentence: string) => {
    const bare = sentence.replace(quotes, '')
    return excerpt.replace(quotes, '').includes(bare) || bare.includes(excerpt.replace(quotes, ''))
  }
  const shown = matchedSentences(text, translation).filter(({ texts }) => texts.some(isShown))
  if (shown.length === 0) return { text: excerpt, translation }
  const whole = shown.flatMap(({ texts }) => texts).join(' ')
  return { text: whole.length > excerpt.length ? whole : excerpt, translation: balanced(shown.map(({ translation }) => translation).join('')) }
}

function balanced(translation: string) {
  const [opened, closed] = [translation.split('「').length, translation.split('」').length]
  if (opened > closed) return `${translation}」`
  return opened < closed ? `「${translation}` : translation
}

function mismatch({ texts, translation }: MatchedSentences, ratio: number) {
  const text = texts.join(' ')
  const expected = text.length * ratio
  const length = Math.abs(translation.length - expected) / (Math.sqrt(expected) * lengthSpread)
  return length + signs.filter(([english, chinese]) => english.test(text) !== chinese.test(translation)).length * signCost
}

function chineseSentences(translation: string) {
  const found: string[] = []
  for (const sentence of translation.match(chineseSentence) ?? []) {
    if (found.length > 0 && found[found.length - 1].endsWith('」') && speechTag.test(sentence)) found[found.length - 1] += sentence
    else if (sentence.trim()) found.push(sentence.trim())
  }
  return found
}
