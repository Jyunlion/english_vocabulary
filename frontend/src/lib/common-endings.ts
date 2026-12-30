import type { WordPart } from './book'

const endingsOf: Record<string, string[]> = {
  名詞字尾: ['age', 'ance', 'ancy', 'ary', 'ation', 'ence', 'ency', 'ian', 'ics', 'ing', 'ion', 'ism', 'ition', 'ity', 'ization', 'ment', 'ness', 'ory', 'ship', 'tion', 'ure'],
  動詞字尾: ['ate', 'ify', 'ish', 'ize'],
  形容詞字尾: ['able', 'al', 'an', 'ant', 'ar', 'ary', 'ate', 'ed', 'ent', 'ful', 'ial', 'ible', 'ic', 'ical', 'ing', 'ish', 'ive', 'less', 'ory', 'ous', 'ulent'],
  副詞字尾: ['ly'],
  人: ['arian', 'ian', 'ist', 'or'],
  能夠: ['able', 'ible'],
}

const lookalikes = new Set(['criterion', 'legislation', 'miniature'])

export function commonEndingOf({ form, meaning, translation, kind }: WordPart, headword: string) {
  if (kind !== 'suffix' || lookalikes.has(headword)) return null
  const endings = endingsOf[(translation ?? meaning).split('，')[0]] ?? []
  const [longest] = endings.filter((ending) => form.endsWith(ending) && headword.includes(ending)).sort((one, other) => other.length - one.length)
  const hasMoreLetters = longest !== undefined && /[a-z]/.test(form.slice(0, -longest.length).replace(/\([^)]*\)/g, ''))
  return hasMoreLetters ? longest : null
}
