import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { QueryState } from '@/components/query-state'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { affixColor } from '@/lib/book'
import { cn } from '@/lib/utils'
import type { SectionProgress } from './api'
import { currentGroup, groupKey, groupSections, type Group } from './groups'
import { ReadingLists } from './reading-list'
import { SearchResults } from './search-results'

export function BookPage() {
  const [params, setParams] = useSearchParams()
  const [text, setText] = useState(params.get('q') ?? '')
  const isSearching = text.trim() !== ''

  function search(next: string) {
    setText(next)
    setParams(next ? { q: next } : {}, { replace: true })
  }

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
        onChange={(event) => search(event.target.value)}
      />
      {!isSearching && <ReadingLists />}
      {isSearching ? <SearchResults text={text.trim()} /> : <GroupList />}
    </>
  )
}

function GroupList() {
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
          <Groups groups={groupSections(data.sections)} />
        )
      }
    </QueryState>
  )
}

const allClosed = 'none'

function Groups({ groups }: { groups: Group[] }) {
  const [params, setParams] = useSearchParams()
  const chosen = params.get('open')
  const current = currentGroup(groups)
  const open = chosen ?? (current && groupKey(current))
  const chosenItem = useRef<HTMLLIElement>(null)

  useEffect(() => {
    chosenItem.current?.scrollIntoView({ block: 'nearest' })
  }, [chosen])

  return [...new Set(groups.map(({ part }) => part))].map((part) => (
    <section key={part} className="mb-10">
      <h2 className="text-xl font-bold">Part {part}</h2>
      <ul className="mt-3 border-t">
        {groups
          .filter((group) => group.part === part)
          .map((group) => {
            const key = groupKey(group)
            const isOpen = key === open
            return (
              <li key={key} ref={key === chosen ? chosenItem : undefined} className="border-b">
                <h3>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    className="flex min-h-14 w-full items-center gap-3 py-2 text-left outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    onClick={() => setParams({ open: isOpen ? allClosed : key }, { replace: true })}
                  >
                    <span className={cn('flex-1', isOpen && 'font-bold')}>{group.title}</span>
                    <span className="shrink-0 text-muted-foreground tabular-nums">
                      <span className="sr-only">學過 </span>
                      {group.learnedCount}/{group.wordCount}
                    </span>
                    <ChevronDown aria-hidden className={cn('size-5 shrink-0', isOpen && 'rotate-180')} />
                  </button>
                </h3>
                {isOpen && <SectionLinks sections={group.sections} />}
              </li>
            )
          })}
      </ul>
    </section>
  ))
}

function SectionLinks({ sections }: { sections: SectionProgress[] }) {
  return (
    <ul className="mb-4 ml-4 border-t">
      {sections.map((section) => (
        <li key={section.id} className="border-b last:border-b-0">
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
  )
}
