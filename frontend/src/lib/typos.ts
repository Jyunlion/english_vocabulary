const minSimilarLength = 4
const twoTyposLength = 7

export function allowedTypos(typed: string) {
  if (!/^[a-z -]+$/.test(typed) || typed.length < minSimilarLength) return 0
  return typed.length < twoTyposLength ? 1 : 2
}

export function typosBetween(from: string, to: string) {
  let beforePrevious: number[] = []
  let previous = Array.from({ length: to.length + 1 }, (_, index) => index)
  for (let i = 0; i < from.length; i++) {
    const current = [i + 1]
    for (let j = 0; j < to.length; j++) {
      const replaced = previous[j] + (from[i] === to[j] ? 0 : 1)
      current.push(Math.min(replaced, previous[j + 1] + 1, current[j] + 1))
      if (i > 0 && j > 0 && from[i] === to[j - 1] && from[i - 1] === to[j]) current[j + 1] = Math.min(current[j + 1], beforePrevious[j - 1] + 1)
    }
    beforePrevious = previous
    previous = current
  }
  return previous[to.length]
}

const mostSuggested = 3

function withoutDoubles(word: string) {
  return word.replace(/(.)\1/g, '$1')
}

export function closestSpellings(words: string[], typed: string) {
  const text = typed.toLowerCase()
  if (allowedTypos(text) === 0) return []
  const sameLetters = (word: string) => Number([...word].toSorted().join('') === [...text].toSorted().join(''))
  const onlyDoublesDiffer = (word: string) => withoutDoubles(word) === withoutDoubles(text)
  const sameStart = (word: string) => Number(word[0] === text[0])
  return words
    .filter((word) => word.length >= minSimilarLength && Math.abs(word.length - text.length) <= 1 && (typosBetween(text, word) === 1 || (word !== text && onlyDoublesDiffer(word))))
    .toSorted((a, b) => sameLetters(b) - sameLetters(a) || sameStart(b) - sameStart(a) || a.localeCompare(b))
    .slice(0, mostSuggested)
}
