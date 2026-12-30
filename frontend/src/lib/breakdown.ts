import type { WordPart } from './book'

type SplitText = { parts: WordPart[] | null; headword: string; origin?: string }
export type Breakdown = { parts: WordPart[]; book: WordPart[]; isWholeWord: boolean; story: string; aid: string }

const correction = /^(?:其實|(可能))是「(.+)」$/
const bookQuote = /^書上(?:把 .+? )?拆成「([^」]+)」，/
const wholeWordCorrection = /(?:字源(?:其實|(可能))是[^「。；]*|^這裡拆開的意思對不上，字源是)「([^」]+)」/
const bookAid = /^書上用「[^」]+」幫助聯想：([^。]+)。/
const memoryAid = /(?:^|；)(記的時候可以想成[^；。]+)[；。]/
const drawnLead = /^(?:這裡其實|字源(?:其實|可能)?)是(?:「[^」]+」(?!（)[：，；。]?)?/

function truth(guess: string | undefined, meaning: string) {
  return guess ? `可能是${meaning}` : meaning
}

function withoutDrawnReading(origin: string) {
  const aid = bookAid.exec(origin) ?? memoryAid.exec(origin)
  const story = (aid ? origin.replace(aid[0], '') : origin)
    .replace(bookQuote, '')
    .replace(/^這裡拆開的意思對不上，/, '')
    .replace(drawnLead, '')
  return { story, aid: aid ? `${aid[1]}。` : '' }
}

export function breakdownOf({ parts, headword, origin = '' }: SplitText): Breakdown {
  const split = parts ?? []
  const corrected = split.filter(({ translation }) => translation && correction.test(translation))
  if (corrected.length > 0) {
    const quoted = corrected.length === 1 ? bookQuote.exec(origin)?.[1] : undefined
    return {
      parts: split.map((part) => {
        const found = correction.exec(part.translation ?? '')
        return found ? { form: part.form, kind: part.kind, meaning: truth(found[1], found[2]) } : part
      }),
      book: corrected.map(({ form, kind, meaning }) => ({ form, kind, meaning, translation: quoted })),
      isWholeWord: false,
      ...withoutDrawnReading(origin),
    }
  }
  const found = split.length > 0 ? wholeWordCorrection.exec(origin) : null
  if (found) return { parts: [{ form: headword, kind: 'root', meaning: truth(found[1], found[2]) }], book: split, isWholeWord: true, ...withoutDrawnReading(origin) }
  return { parts: split, book: [], isWholeWord: false, story: origin, aid: '' }
}
