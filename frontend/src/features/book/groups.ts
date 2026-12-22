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
