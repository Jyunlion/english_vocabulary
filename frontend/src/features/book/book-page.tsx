import { useEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Link, useLocation, useNavigationType, useSearchParams } from 'react-router'
import { ProgressFigure } from '@/components/progress-figure'
import { QueryState } from '@/components/query-state'
import { Steady } from '@/components/steady'
import { Input } from '@/components/ui/input'
import { useRelatedTerms } from '@/features/learned/api'
import { useSummary } from '@/lib/summary'
import { cn } from '@/lib/utils'
import { useAffixes, useGuides, useReadings, useSections } from './api'
import { BookSize } from './book-size'
import { currentGroup, groupKey, groupSections, type Group } from './groups'
import { Guides } from './guides'
import { ReadingLists } from './reading-list'
import { SearchResults } from './search-results'
import { SectionLinks } from './section-links'
import { WordTools } from './word-tools'

export function BookPage() {
  const [params, setParams] = useSearchParams()
  const [text, setText] = useState(params.get('q') ?? '')
  const { key } = useLocation()
  const navigation = useNavigationType()
  const [shownKey, setShownKey] = useState(key)
  if (key !== shownKey) {
    setShownKey(key)
    if (navigation !== 'REPLACE') setText(params.get('q') ?? '')
  }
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
        placeholder="搜尋單字、意思、頁碼或短文"
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        maxLength={50}
        className="mt-6 mb-8 h-12 text-base md:text-base"
        value={text}
        onChange={(event) => search(event.target.value)}
      />
      {isSearching ? <SearchResults text={text.trim()} /> : <Contents />}
    </>
  )
}

function Contents() {
  const sections = useSections()
  const terms = useRelatedTerms()
  const summary = useSummary()
  const loading = [sections, terms, useReadings(), summary, useAffixes(), useGuides()]
  return (
    <Steady until={loading}>
      <WordTools />
      <ReadingLists />
      <QueryState query={sections}>
        {(data) =>
          data.length === 0 ? (
            <p>
              還沒有單字。
              <Link to="/import" className="inline-flex min-h-11 items-center underline underline-offset-4">
                匯入內容
              </Link>
            </p>
          ) : (
            <>
              <Groups groups={groupSections(data)} />
              <section className="mb-10">
                <h2 className="mb-3 text-xl font-bold">說明</h2>
                <div className="border-t">
                  <Guides />
                  {terms.data && <BookSize wordCount={data.reduce((sum, { wordCount }) => sum + wordCount, 0)} repeatsLeft={summary.data?.repeatsLeft ?? 0} terms={terms.data} />}
                </div>
              </section>
            </>
          )
        }
      </QueryState>
    </Steady>
  )
}

const allClosed = 'none'
const meaningGroup = /^表示(.+)的(字首|字根|字尾)(.*)$/

function GroupName({ title, isOpen }: { title: string; isOpen: boolean }) {
  const [, meaning, kind, rest] = meaningGroup.exec(title) ?? []
  return (
    <span className={cn('flex-1', isOpen && 'font-bold')}>
      {meaning ? (
        <>
          {meaning.replaceAll(/[「」]/g, '')} <span className="text-muted-foreground">{kind}{rest}</span>
        </>
      ) : (
        title
      )}
    </span>
  )
}

function Groups({ groups }: { groups: Group[] }) {
  const [params, setParams] = useSearchParams()
  const chosen = params.get('open')
  const current = currentGroup(groups)
  const open = chosen ?? (current && groupKey(current))
  const chosenItem = useRef<HTMLLIElement>(null)

  const isShown = useRef(false)

  useEffect(() => {
    chosenItem.current?.scrollIntoView({ block: isShown.current ? 'nearest' : 'start' })
    isShown.current = true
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
                    <GroupName title={group.title} isOpen={isOpen} />
                    <ProgressFigure spoken={`學過 ${group.learnedCount}，共 ${group.wordCount} 個`} done={group.learnedCount} total={group.wordCount} />
                    <ChevronDown aria-hidden className={cn('size-5 shrink-0', isOpen && 'rotate-180')} />
                  </button>
                </h3>
                {isOpen && (
                  <div className="mb-4 ml-4">
                    <SectionLinks sections={group.sections} />
                  </div>
                )}
              </li>
            )
          })}
      </ul>
    </section>
  ))
}
