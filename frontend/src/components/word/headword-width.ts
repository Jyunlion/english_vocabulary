const narrow = { letters: /[fijlt]/, ems: 0.43 }
const wide = { letters: /[mwA-Z]/, ems: 0.88 }
const usualEms = 0.62

function letterEms(letter: string) {
  return [narrow, wide].find(({ letters }) => letters.test(letter))?.ems ?? usualEms
}

export function widestRunEms(headword: string) {
  const runs = headword.split(' ').map((run) => [...run].reduce((total, letter) => total + letterEms(letter), 0))
  return Math.max(...runs)
}
