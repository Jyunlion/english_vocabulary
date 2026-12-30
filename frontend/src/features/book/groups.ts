import type { SectionProgress } from './api'

export type Progress = { wordCount: number; learnedCount: number }
export type Group = Progress & { part: number; title: string; sections: SectionProgress[] }
export type Part = Progress & { part: number; kind: string; groups: Group[] }

export function groupSections(sections: SectionProgress[]) {
  const groups: Group[] = []
  for (const section of sections) {
    let group = groups.at(-1)
    if (group?.title !== section.group || group.part !== section.part) {
      group = { part: section.part, title: section.group, sections: [], wordCount: 0, learnedCount: 0 }
      groups.push(group)
    }
    group.sections.push(section)
    group.wordCount += section.wordCount
    group.learnedCount += section.learnedCount
  }
  return groups
}

function hasNewWords({ sections }: Group) {
  return sections.some(({ learnedCount, laterCount = 0, wordCount }) => learnedCount + laterCount < wordCount)
}

export function currentGroup(groups: Group[]) {
  return groups.find(hasNewWords) ?? groups.find((group) => group.learnedCount < group.wordCount) ?? groups.at(-1)
}

export function groupParts(groups: Group[]): Part[] {
  return [...new Set(groups.map(({ part }) => part))].map((part) => {
    const inPart = groups.filter((group) => group.part === part)
    const kinds = new Set(inPart.map(({ title }) => tileLabel(title).kind).filter(Boolean))
    return {
      part,
      kind: kinds.size === 1 ? [...kinds][0] : '',
      groups: inPart,
      wordCount: inPart.reduce((sum, { wordCount }) => sum + wordCount, 0),
      learnedCount: inPart.reduce((sum, { learnedCount }) => sum + learnedCount, 0),
    }
  })
}

export type Fold = { name: string; kind: 'part' | 'finished' | 'ahead'; groups: Group[] }

export function holds({ groups }: Fold, key: string | null) {
  return groups.some((group) => groupKey(group) === key)
}

const fewestToFold = 4
const nextInSight = 2

export function foldsOf({ part, groups }: Part, studying?: Group): Fold[] {
  const name = `part-${part}`
  if (part !== studying?.part) return [{ name, kind: 'part', groups }]
  const place = groups.indexOf(studying)
  const finished = groups.slice(0, place).filter(({ learnedCount, wordCount }) => learnedCount >= wordCount)
  const ahead = groups.slice(place + 1 + nextInSight).filter(({ learnedCount }) => learnedCount === 0)
  const folds: Fold[] = [
    { name, kind: 'finished', groups: finished },
    { name: `${name}-ahead`, kind: 'ahead', groups: ahead },
  ]
  return folds.filter(({ groups }) => groups.length >= fewestToFold)
}

const meaningGroup = /^表示(.+)的(字首|字根|字尾)(.*)$/

export function tileLabel(title: string) {
  const [, meaning, kind = '', rest] = meaningGroup.exec(title) ?? []
  return { name: meaning ? meaning.replaceAll(/[「」]/g, '') + rest : title, kind }
}

export function spokenProgress({ learnedCount, wordCount }: Progress) {
  return `學過 ${learnedCount}，共 ${wordCount} 個`
}

export function groupKey({ part, title }: Pick<Group, 'part' | 'title'>) {
  return `${part}-${title}`
}

export function groupLink({ part, group }: { part: number; group: string }) {
  return `/book?open=${encodeURIComponent(groupKey({ part, title: group }))}`
}

export function matchingGroups(sections: SectionProgress[], text: string) {
  return groupSections(sections).filter(({ title }) => title.includes(`「${text}」`))
}

const shortestMeaning = 3
const mostMatches = 6

export function matchingSections(sections: SectionProgress[], text: string, translations: Record<string, string> = {}) {
  const typed = text.toLowerCase().replaceAll('-', '')
  if (typed === '') return []
  return sections
    .filter(({ affix, variants, meaning }) => {
      const spellings = [affix, ...variants].map((form) => form.toLowerCase().replaceAll('-', ''))
      return (
        spellings.includes(typed) ||
        translations[affix]?.split('，').includes(typed) ||
        (typed.length >= shortestMeaning && meaning.toLowerCase().split(/[^a-z]+/).includes(typed))
      )
    })
    .slice(0, mostMatches)
}
