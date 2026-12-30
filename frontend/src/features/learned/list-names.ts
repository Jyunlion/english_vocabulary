import { dayLabel } from './day-label'

const listNames: Record<string, string> = { forgotten: '常忘記的', lookalikes: '容易搞混的', 'near-synonyms': '意思相近的', 'word-forms': '選詞性', patterns: '選介系詞', collocations: '選搭配', firm: '看中文想英文', recent: '最近學的', week: '7 天內忘過的', related: '衍生、同義字', beyond: '猜書外的字', saved: '自己收的', affixes: '字首字根', exam: '小考答錯的', 'missed-uses': '上次答錯的', listening: '聽句子', 'mixed-uses': '混著考' }

export function listName(chosen: string, today: string) {
  return listNames[chosen] ?? `${dayLabel(chosen, today)}學的`
}
