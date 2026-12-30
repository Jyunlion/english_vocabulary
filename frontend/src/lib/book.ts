export type Clip = { start: number; end: number }
export type PartKind = 'prefix' | 'root' | 'suffix'
export type WordPart = { form: string; meaning: string; translation?: string; kind: PartKind }
export type Sense = { partOfSpeech: string; meaning: string }
export type Related = Sense & { relation: 'derivative' | 'synonym' | 'antonym'; term: string }
export type Example = { text: string; translation: string; focus: string[] | null; senses?: Record<string, string>; underlines?: Clip[]; audio: Clip | null }

export type AffixSample = { headword: string; parts: WordPart[]; senses: Sense[] }
export type SameSpelling = { spelling: string; affix: string; meaning: string }
export type AffixDetail = { variants: string[]; meaning: string; translation: string; sample: AffixSample }

export type Option = { term: string; meaning: string }

export type Marked = Pick<Example, 'text' | 'focus' | 'underlines'>

type FilledSentence = { text: string; translation: string; focus: string[] }

export type Pattern = FilledSentence & { phrase: string; meaning: string; wrong: string[]; tip?: string; again?: FilledSentence }

type FormQuestion = FilledSentence & { reason: string }

export type WordForm = FormQuestion & { forms: (Sense & { term: string })[]; again?: FormQuestion }

export type NearSynonym = FilledSentence & { difference: string; again?: FilledSentence; others: { headword: string; meaning: string; difference: string }[] }

export type BeyondQuestion = { sentence: Pick<Example, 'text' | 'translation' | 'focus'>; wrong: string[] }

export type Word = {
  id: number
  sectionId: number
  headword: string
  page: number
  track: number
  note: string
  ownSentences?: { readingId: number; title: string; text: string; focus: string[] }[]
  story: { readingId: number; title: string; text: string; focus: string[]; senses?: Record<string, string>; paragraphText?: string; paragraphTranslation: string; isEpisode?: boolean } | null
  storyIds?: number[]
  frequency?: 'common' | 'rare' | ''
  newSentence?: Pick<Example, 'text' | 'translation' | 'focus' | 'senses'> | null
  pattern?: Pattern | null
  collocation?: Pattern | null
  wordForm?: WordForm | null
  nearSynonym?: NearSynonym | null
  origin?: string
  usageNote?: string
  mixUps?: { tip: string; others: { headword: string; meaning: string }[] }[]
  pronunciations: string[]
  audio: Clip | null
  parts: WordPart[] | null
  senses: Sense[]
  related: Related[] | null
  examples: Example[]
  relatedTo?: Pick<Word, 'headword' | 'senses'> & Pick<Related, 'relation'> & { example: Marked | null; parts: WordPart[] | null; origin?: string }
  options?: Option[]
  nextOptions?: Option[]
  beyond?: BeyondQuestion
  isSaved?: true
  listedAffix?: AffixDetail & { sameSpelling: SameSpelling[] }
}

export const relationLabel: Record<Related['relation'], string> = {
  derivative: '衍生',
  synonym: '同義',
  antonym: '反義',
}

export const relationText: Record<Related['relation'], string> = {
  derivative: '同一組的單字',
  synonym: '意思相近的',
  antonym: '意思相反的',
}

export type Section = {
  id: number
  part: number
  group: string
  affix: string
  variants: string[]
  meaning: string
}

export function affixColor(part: number) {
  if (part === 1 || part === 3) return 'text-prefix'
  if (part === 2 || part === 4) return 'text-root-part'
  return 'text-foreground'
}

const mostMeanings = 2

export function shortMeaning(senses: Pick<Sense, 'meaning'>[]) {
  const meanings = senses.flatMap(({ meaning }) => meaning.replace(/（書上[^）]*）/g, '').split('；'))
  return [...new Set(meanings)].slice(0, mostMeanings).join('；')
}

export function withoutSpellings(meaning: string) {
  return meaning.replace(/（[^（）]*[A-Za-z][^（）]*）/g, '') || meaning
}

export function allMeanings(senses: Pick<Sense, 'meaning'>[]) {
  return [...new Set(senses.flatMap(({ meaning }) => meaning.split('；')))].join('；')
}

export function withoutRepeats(meaning: string) {
  return [...new Set(meaning.split(/[；，]/))].join('、')
}

export function groupRelated(related: Related[] | null) {
  const groups: { relation: Related['relation']; term: string; senses: Sense[] }[] = []
  for (const { relation, term, partOfSpeech, meaning } of related ?? []) {
    const last = groups.at(-1)
    if (last?.term === term && last.relation === relation) last.senses.push({ partOfSpeech, meaning })
    else groups.push({ relation, term, senses: [{ partOfSpeech, meaning }] })
  }
  return groups
}

export function splitByFocus({ text, focus }: Marked) {
  if (!focus || focus.length === 0) return [{ text, isFocus: false }]
  const pattern = new RegExp(`(?<![A-Za-z])(${focus.map(escapePattern).join('|')})(?![A-Za-z])`)
  return text
    .split(pattern)
    .filter(Boolean)
    .map((piece) => ({ text: piece, isFocus: focus.includes(piece) }))
}

const onlyArticle = /^\s*(?:an?|the)?\s*$/i

export function splitByMarks({ text, focus, underlines = [] }: Marked) {
  const edges = [0, ...underlines.flatMap(({ start, end }) => [start, end]), text.length]
  return edges.slice(1).flatMap((end, index) => {
    const pieces = splitByFocus({ text: text.slice(edges[index], end), focus }).filter(({ text }) => text !== '')
    const isUnderlined = index % 2 === 1
    return pieces.map((piece) => ({ ...piece, isUnderlined, isInPhrase: isUnderlined && pieces.some(({ isFocus }) => isFocus) && pieces.some(({ text, isFocus }) => !isFocus && !onlyArticle.test(text)) }))
  })
}

export function articleBeforeBlank(text: string) {
  const article = /\b(an?) $/i.exec(text)?.[1]
  return article ? { before: text.slice(0, -article.length - 1), article, hidden: `${article[0]}(n)` } : null
}

export function hideArticle(textBeforeBlank: string) {
  const found = articleBeforeBlank(textBeforeBlank)
  return found ? `${found.before}${found.hidden} ` : textBeforeBlank
}

export function splitTrailingMarks(text: string) {
  const marks = /^[^\p{L}\p{N}\s]*/u.exec(text)?.[0] ?? ''
  return { marks, rest: text.slice(marks.length) }
}

function escapePattern(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function partsGist(parts: WordPart[] | null) {
  return parts?.map(({ form, meaning, translation = meaning }) => (translation === form ? form : `${form} ${translation}`)).join(' ＋ ') || undefined
}
