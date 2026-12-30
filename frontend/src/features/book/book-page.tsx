import { useRef, useState } from 'react'
import { useLocation, useNavigationType, useSearchParams } from 'react-router'
import { NoWords } from '@/components/empty-state'
import { QueryState } from '@/components/query-state'
import { SearchField } from '@/components/search-field'
import { Steady } from '@/components/steady'
import { useRelatedTerms } from '@/features/learned/api'
import { useSlashToSearch } from '@/lib/shortcuts'
import { keptSummary, useSummary } from '@/lib/summary'
import { useIsWide } from '@/lib/use-is-wide'
import { cn } from '@/lib/utils'
import { useAffixes, useReadings, useSections } from './api'
import { BookFrame, MapFrame } from './book-frame'
import { BookMap } from './book-map'
import { BookSize } from './book-size'
import { groupSections } from './groups'
import { Guides } from './guides'
import { useKeptSentences } from './kept-sentences'
import { ReadingLists } from './reading-list'
import { SearchResults } from './search-results'
import { useHasStories } from './use-has-stories'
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
  const searchField = useRef<HTMLInputElement>(null)
  useSlashToSearch(searchField)
  const isSearching = text.trim() !== ''

  function search(next: string) {
    setText(next)
    setParams(next ? { q: next } : {}, { replace: true })
  }

  return (
    <>
      <div className="lg:mb-6 lg:flex lg:items-center lg:gap-8">
        <h1 className="shrink-0 text-3xl font-bold">全書</h1>
        <SearchField
          field={searchField}
          hasShortcut
          label="搜尋單字"
          placeholder="單字、意思、頁碼或短文"
          className={cn('mt-4 lg:my-0 lg:flex-1', isSearching ? 'mb-4' : 'mb-8')}
          value={text}
          onChange={search}
        />
      </div>
      {isSearching ? <SearchResults text={text.trim()} /> : <Contents />}
    </>
  )
}

function Contents() {
  const sections = useSections()
  const terms = useRelatedTerms()
  const summary = useSummary()
  const hasStories = useHasStories()
  const loading = [sections, terms, useReadings(), summary, useAffixes(), useKeptSentences()]
  const isWide = useIsWide()
  const isEmpty = sections.data?.length === 0
  const hasContent = keptSummary()?.wordCount !== 0
  return (
    <Steady until={loading} frame={hasContent && <BookFrame sections={sections.data} />}>
      {!isEmpty && isWide && <WordTools />}
      <QueryState query={sections} frame={hasContent && <MapFrame />}>
        {(data) =>
          data.length === 0 ? (
            <div className="mb-10">
              <NoWords />
            </div>
          ) : (
            <BookMap groups={groupSections(data)} hasStories={hasStories} />
          )
        }
      </QueryState>
      {(isEmpty || !isWide) && <WordTools />}
      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-14">
        <ReadingLists />
        {sections.data && sections.data.length > 0 && (
          <section className="mb-10">
            <h2 className="mb-3 text-xl font-bold">說明</h2>
            <div className="border-t">
              <Guides />
              {terms.data && <BookSize wordCount={sections.data.reduce((sum, { wordCount }) => sum + wordCount, 0)} repeatsLeft={summary.data?.repeatsLeft ?? 0} terms={terms.data} />}
            </div>
          </section>
        )}
      </div>
    </Steady>
  )
}
