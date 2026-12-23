import type { ListedAffix, StudiedWord } from '@/features/book/api'

const firstAffixId = 20_000_000
const affixesPerRound = 20

export function affixQuestions(affixes: ListedAffix[]): StudiedWord[] {
  return affixes.map(({ affix, translation, ...detail }, index) => ({
    id: -(firstAffixId + index),
    headword: affix,
    listedAffix: detail,
    senses: [{ partOfSpeech: '', meaning: translation || detail.meaning }],
    sectionId: 0,
    page: 0,
    track: 0,
    note: '',
    story: null,
    pronunciations: [],
    audio: null,
    parts: null,
    related: null,
    examples: [],
    status: 'learning',
    known: false,
    dueInDays: null,
  }))
}

export function waitingAffixes(affixes: ListedAffix[]) {
  return affixes.filter(({ isWaiting }) => isWaiting)
}

export function affixRound(affixes: ListedAffix[]) {
  const waiting = new Map(waitingAffixes(affixes).map(({ affix, timesForgotten }) => [affix, timesForgotten]))
  return affixQuestions(affixes)
    .filter(({ headword }) => waiting.has(headword))
    .toSorted((a, b) => (waiting.get(b.headword) ?? 0) - (waiting.get(a.headword) ?? 0))
    .slice(0, affixesPerRound)
}
