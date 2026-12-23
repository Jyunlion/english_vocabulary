import type { ListedAffix } from '@/features/book/api'

type Meaning = Pick<ListedAffix, 'meaning' | 'translation'>

const sameIdeas: [idea: string, wordings: RegExp][] = [
  ['二', /兩/g],
  ['不', /沒有|反對|無/g],
  ['離', /向外/g],
]
const emptyLetters = new Set('的在，；、')
const emptyWords = new Set(['and', 'the', 'from', 'with', 'for', 'into', 'intensifier'])
const shortestWord = 3

export function meansAlike(a: Meaning, b: Meaning) {
  return overlaps(letters(a), letters(b)) || overlaps(englishWords(a), englishWords(b))
}

function letters({ translation }: Meaning) {
  return [...sameIdeas.reduce((text, [idea, wordings]) => text.replace(wordings, idea), translation)].filter((letter) => !emptyLetters.has(letter))
}

function englishWords({ meaning }: Meaning) {
  return meaning.toLowerCase().split(/[^a-z]+/).filter((word) => word.length >= shortestWord && !emptyWords.has(word))
}

function overlaps(a: string[], b: string[]) {
  return a.some((item) => b.includes(item))
}
