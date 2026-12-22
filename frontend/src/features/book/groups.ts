import type { SectionProgress } from './api'

export type Group = { part: number; title: string; sections: SectionProgress[]; wordCount: number; learnedCount: number }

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

export function currentGroup(groups: Group[]) {
  return groups.find((group) => group.learnedCount < group.wordCount) ?? groups.at(-1)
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
