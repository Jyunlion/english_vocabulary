import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { QueryState } from '@/components/query-state'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { affixColor } from '@/lib/book'
import { cn } from '@/lib/utils'
import type { SectionProgress } from './api'
import { SearchResults } from './search-results'

export function BookPage() {
  const [text, setText] = useState('')
  const isSearching = text.trim() !== ''
  return (
    <>
      <h1 className="text-3xl font-bold">全書</h1>
      <Input
        type="search"
        aria-label="搜尋單字"
        placeholder="搜尋英文或中文"
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        maxLength={50}
        className="mt-6 mb-8 h-12 text-base md:text-base"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      {isSearching ? <SearchResults text={text.trim()} /> : <SectionList />}
    </>
  )
}

function SectionList() {
  const sections = useQuery({
    queryKey: ['sections'],
    queryFn: () => api<{ sections: SectionProgress[] }>('/sections'),
  })
  return (
    <QueryState query={sections}>
      {(data) =>
        data.sections.length === 0 ? (
          <p>
            還沒有單字。
            <Link to="/import" className="inline-flex min-h-11 items-center underline underline-offset-4">
              匯入內容
            </Link>
          </p>
        ) : (
          groupSections(data.sections).map(({ title, sections: members }) => (
            <section key={title} className="mb-10">
              <h2 className="text-xl font-bold">{title}</h2>
              <ul className="mt-3 border-t">
                {members.map((section) => (
                  <li key={section.id} className="border-b">
                    <Link
                      to={`/book/${section.id}`}
                      className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 py-4 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      <span>
                        <span lang="en" className={cn('mr-3 text-xl font-bold', affixColor(section.part))}>
                          {section.affix}
                        </span>
                        <span lang="en">{section.meaning}</span>
                      </span>
                      <span>
                        學過 {section.learnedCount}，共 {section.wordCount}
                      </span>
                      <progress
                        aria-hidden
                        className="book-progress col-span-2 h-1.5!"
                        max={section.wordCount}
                        value={section.learnedCount}
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )
      }
    </QueryState>
  )
}

function groupSections(sections: SectionProgress[]) {
  const groups: { title: string; sections: SectionProgress[] }[] = []
  for (const section of sections) {
    const title = `Part ${section.part} ${section.group}`
    const last = groups.at(-1)
    if (last?.title === title) last.sections.push(section)
    else groups.push({ title, sections: [section] })
  }
  return groups
}
