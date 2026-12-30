import { sentences } from '@/lib/use-read-aloud'
import type { Reading } from './api'

export type Genre = 'plain' | 'dialogue' | 'letter' | 'notice'
export type Kind = 'story' | 'dialogue' | 'letter' | 'notice' | 'document' | 'several'
export type Field = { label: string; value: string }
export type Speaker = { name: string; time: string; isOnRight: boolean }
export type Shape = { heading: string; fields: Field[]; speaker?: Speaker; greeting: string; body: string; closing?: { phrase: string; name: string } }
export type Sheet = { genre: Genre; first: number; shapes: Shape[]; envelope: Field[] }

type Source = Pick<Reading, 'translation' | 'own'> & { paragraphs: { text: string }[] }

const kindEnding = /（([^）]+)）$/
const storyKinds = ['簡單', '連載']
const noticeKind = /公告|通知|廣告|邀請|說明|電子報|時刻表|估價單|會議紀錄/
const letterKind = /信$|郵件$|^通知$|^進度報告$|^交接清單$/
const textNumber = /^Text \d+: /
const minutesHeading = /^Meeting notes\b/
const longestHeading = 90
const spokenLine = /^([A-Z][A-Za-z.’' ]{0,24})(?: \(([^()]{1,40})\))?: (?=\S)/
const labels = 'From|To|Subject|Present|Topic'
const nextSentence = '(?=\\s+[^\\p{Ll}\\s])'
const nextLabel = `(?=\\s+(?:${labels}): )`
const shortened = 'Mr|Mrs|Ms|Dr|St|Prof|No|Inc|Co|Ltd|[ap]\\.m'
const surnameAhead = "(?=\\.\\s+(?:\\p{Lu}\\.\\s*)*(?!(?:Dear|Hi|Hello)\\s)\\p{Lu}[\\p{L}\\p{M}’'-]+(?![\\p{L}\\p{M}’'-]|\\s+(?!(?:of|at|from|and)\\s)\\p{Ll}))"
const fieldOfText = headerField('Subject|Topic', shortened)
const fieldOfPeople = headerField('From|To|Present', `${shortened}|\\p{Lu}${surnameAhead}`)
const letterField = /^(?:From|To|Subject): /
const greetingLine = /^(?:Dear|Hi|Hello)(?: (?:(?:Mr|Mrs|Ms|Dr)\.|[^\s,.!?:]+)){0,5},(?:\s+|$)/
const greetingWord = /^(?:Dear|Hi|Hello)\s*/
const nameLetters = "[\\p{L}\\p{M}\\d.’'-]*"
const closingLine = new RegExp(`^(\\p{Lu}\\p{Ll}+(?: \\p{Ll}+){0,3},)\\s+(\\p{Lu}${nameLetters}(?: (?:[\\p{Lu}&]${nameLetters}|of|the|and|for)){0,7}(?:, (\\p{L}[\\p{L}\\p{M}\\d.’'& -]*))?)$`, 'u')
const usualClosing = /\b(?:regards|wishes|sincerely|faithfully|truly|thanks|best|cheers|love)\b/i
const lowercaseTitle = /^(?!(?:for|to|and|but|so|if|as|at|in|on|the|please|see|call|let)\b)(?!.*\b(?:I|you|me|us|we|it|will|is|are)\b)\p{Ll}[^.]*$/u

function kindNameOf({ translation }: Pick<Source, 'translation'>) {
  return kindEnding.exec(translation)?.[1] ?? ''
}

export function kindOf(source: Pick<Source, 'translation'>): Kind {
  const name = kindNameOf(source)
  if (!name || storyKinds.includes(name)) return 'story'
  if (name.includes('與')) return 'several'
  if (name.endsWith('對話')) return 'dialogue'
  if (letterKind.test(name)) return 'letter'
  return noticeKind.test(name) ? 'notice' : 'document'
}

function splitAt(text: string, length: number): [string, string] {
  return [text.slice(0, length).trimEnd(), text.slice(length).trimStart()]
}

function splitHeading(text: string): [string, string] {
  const label = textNumber.exec(text)?.[0] ?? ''
  if (!label && !minutesHeading.test(text)) return ['', text]
  const rest = text.slice(label.length)
  const [first = ''] = sentences(rest)
  const isHeading = !letterField.test(rest) && first.length <= longestHeading && first.length < rest.length
  return splitAt(text, isHeading ? label.length + first.length : label.length)
}

function headerField(ofLabels: string, notEnding: string) {
  const fullStop = `(?<!(?<![\\p{L}\\p{M}])(?:${notEnding}))\\.`
  return new RegExp(`^(${ofLabels}): (.+?)(?:(?:${fullStop}|(?<=[?!]))${nextSentence}|(?:${fullStop})?(?:${nextLabel}|$))\\s*`, 'u')
}

function splitFields(text: string): [Field[], string] {
  const found = fieldOfText.exec(text) ?? fieldOfPeople.exec(text)
  if (!found) return [[], text]
  const [fields, rest] = splitFields(text.slice(found[0].length))
  return [[{ label: found[1], value: found[2] }, ...fields], rest]
}

function isDialogue(texts: string[]) {
  const names = texts.map((text) => spokenLine.exec(text)?.[1])
  const speakers = new Set(names)
  return !speakers.has(undefined) && speakers.size > 1 && speakers.size < names.length
}

function isLetter(opening: string, isOwn: boolean) {
  const greeting = greetingLine.exec(opening)?.[0]
  return letterField.test(opening) || (greeting !== undefined && (!isOwn || greeting.trim().includes(' ')))
}

function genreOf(texts: string[], kind: string, isOwn: boolean): Genre {
  if (isDialogue(texts)) return 'dialogue'
  if (storyKinds.includes(kind) || (!kind && !isOwn)) return 'plain'
  if (isLetter(texts[0], isOwn)) return 'letter'
  return noticeKind.test(kind) ? 'notice' : 'plain'
}

function signatureOf(text: string): Shape['closing'] {
  const [, phrase, name, title = ''] = closingLine.exec(text) ?? []
  if (!phrase) return undefined
  const isTitle = !/^\p{Ll}/u.test(title) || (usualClosing.test(phrase) && lowercaseTitle.test(title))
  return isTitle ? { phrase, name } : undefined
}

function shapesOf(genre: Genre, texts: string[]): Shape[] {
  const plain = texts.map((body): Shape => ({ heading: '', fields: [], greeting: '', body }))
  if (genre === 'dialogue') {
    const speakers = [...new Set(texts.map((text) => spokenLine.exec(text)?.[1]))]
    return plain.map((shape) => {
      const [spoken = '', name = '', time = ''] = spokenLine.exec(shape.body) ?? []
      return { ...shape, speaker: { name, time, isOnRight: speakers.indexOf(name) === 1 }, body: shape.body.slice(spoken.length) }
    })
  }
  if (genre === 'plain') return plain
  return plain.map((shape, index) => {
    const [fields, afterFields] = splitFields(shape.body)
    if (genre === 'notice') return { ...shape, fields, body: afterFields }
    const [greeting, body] = splitAt(afterFields, index < 2 || texts.slice(0, index).every((text) => letterField.test(text)) ? (greetingLine.exec(afterFields)?.[0].length ?? 0) : 0)
    const signed = index > 0 && index === texts.length - 1 ? signatureOf(body) : undefined
    return { ...shape, fields, greeting, body: signed ? '' : body, closing: signed }
  })
}

function envelopeOf(shapes: Shape[]): Field[] {
  if (shapes.some(({ fields }) => fields.length > 0)) return []
  const from = shapes.at(-1)?.closing?.name
  const to = shapes.map(({ greeting }) => greeting.replace(greetingWord, '').replace(/,$/, '')).find(Boolean)
  return [...(from ? [{ label: 'From', value: from }] : []), ...(to ? [{ label: 'To', value: to }] : [])]
}

function sheetOf(texts: string[], first: number, kind: string, isOwn: boolean): Sheet {
  const [heading, opening] = splitHeading(texts[0])
  const bodies = [opening, ...texts.slice(1)]
  const genre = genreOf(bodies, kind, isOwn)
  const shapes = shapesOf(genre, bodies)
  return { genre, first, shapes: [{ ...shapes[0], heading }, ...shapes.slice(1)], envelope: genre === 'letter' ? envelopeOf(shapes) : [] }
}

function isOnlyFields({ fields, greeting, body, closing }: Shape) {
  return fields.length > 0 && !greeting && !body && !closing
}

function isOnlyGreeting({ greeting, body }: Shape) {
  return Boolean(greeting) && !body
}

function belongsTogether(before: Shape, after: Shape) {
  if (isOnlyFields(before)) return isOnlyFields(after)
  return isOnlyGreeting(before) || after.closing !== undefined
}

export type Block = { first: number; shapes: Shape[]; isOnEnvelope: boolean }

export function blocksOf({ genre, first, shapes }: Sheet): Block[] {
  return shapes.reduce<Block[]>((blocks, shape, index) => {
    const latest = blocks.at(-1)
    if (genre === 'letter' && latest && belongsTogether(shapes[index - 1], shape)) {
      return [...blocks.slice(0, -1), { ...latest, shapes: [...latest.shapes, shape] }]
    }
    return [...blocks, { first: first + index, shapes: [shape], isOnEnvelope: genre === 'letter' && isOnlyFields(shape) }]
  }, [])
}

export function sheetsOf({ translation, own, paragraphs }: Source): Sheet[] {
  const texts = paragraphs.map(({ text }) => text)
  if (texts.length === 0) return []
  const kind = kindNameOf({ translation })
  const numbered = kind ? texts.flatMap((text, index) => (textNumber.test(text) ? [index] : [])) : []
  const starts = numbered[0] === 0 ? numbered : [0]
  const kinds = kind.split('與')
  return starts.map((start, index) => sheetOf(texts.slice(start, starts[index + 1]), start, kinds.length === starts.length ? kinds[index] : kind, own))
}

export type Range = { start: number; end: number }
export type Places = { heading: Range; speaker: Range; time: Range; fields: Range[]; greeting: Range; body: Range; phrase: Range; signature: Range }

export function placesIn(text: string, { heading, speaker, fields, greeting, body, closing }: Shape): Places {
  let from = 0
  function next(words = '') {
    const start = text.indexOf(words, from)
    from = start + words.length
    return { start, end: from }
  }
  return {
    heading: next(heading),
    speaker: next(speaker?.name),
    time: next(speaker?.time),
    fields: fields.map(({ label, value }) => {
      next(label)
      return next(value)
    }),
    greeting: next(greeting),
    body: next(body),
    phrase: next(closing?.phrase),
    signature: next(closing?.name),
  }
}

export function withoutOnEnvelope(sheets: Sheet[], isHidden: (value: string) => boolean): Sheet[] {
  return sheets.map((sheet) => ({ ...sheet, envelope: sheet.envelope.filter(({ value }) => !isHidden(value)) }))
}
