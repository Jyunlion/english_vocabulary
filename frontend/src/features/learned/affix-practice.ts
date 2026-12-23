import type { ListedAffix, StudiedWord } from '@/features/book/api'
import type { SameSpelling } from '@/lib/book'

const firstAffixId = 20_000_000
const affixesPerRound = 20

export function affixQuestions(affixes: ListedAffix[]): StudiedWord[] {
  return affixes.map((listed, index) => ({
    id: -(firstAffixId + index),
    headword: listed.affix,
    listedAffix: { ...listed, sameSpelling: sameSpellingAs(listed, affixes) },
    senses: [{ partOfSpeech: listed.affix.endsWith('-') ? '字首' : '字根', meaning: (listed.translation || listed.meaning).replaceAll('，', '；') }],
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

function sameSpellingAs(asked: ListedAffix, affixes: ListedAffix[]): SameSpelling[] {
  const spellings = spellingsOf(asked)
  return affixes
    .filter(({ affix }) => affix !== asked.affix)
    .flatMap((other) => {
      const spelling = spellingsOf(other).find((form) => spellings.includes(form))
      return spelling ? [{ spelling, affix: other.affix, meaning: other.translation || other.meaning }] : []
    })
}

function spellingsOf({ affix, variants }: ListedAffix) {
  return [affix, ...variants].map((form) => form.replaceAll('-', ''))
}
