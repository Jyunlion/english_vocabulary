const fewestShared = 2
const fillers = '的地得了著'

export function chineseCharacters(text: string) {
  return new Set([...text].filter((character) => /\p{Script=Han}/u.test(character) && !fillers.includes(character)))
}

type Closeness = { shared: number; extra: number }

export function closestMeaning(meanings: string[], text: string): Closeness | null {
  const typed = chineseCharacters(text)
  const [best] = meanings
    .map((meaning) => {
      const characters = chineseCharacters(meaning)
      const shared = [...typed].filter((character) => characters.has(character)).length
      return { shared, extra: characters.size - shared }
    })
    .toSorted(byCloseness)
  return best && best.shared >= fewestShared && best.shared * 2 >= typed.size ? best : null
}

export function byCloseness(a: Closeness, b: Closeness) {
  return b.shared - a.shared || a.extra - b.extra
}
