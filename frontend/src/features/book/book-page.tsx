import { useState } from 'react'
import { useLocation, useNavigationType, useSearchParams } from 'react-router'
import { EmptyState } from '@/components/empty-state'
import { QueryState } from '@/components/query-state'
import { Steady } from '@/components/steady'
import { Input } from '@/components/ui/input'
import { useRelatedTerms } from '@/features/learned/api'
import { useSummary } from '@/lib/summary'
import { cn } from '@/lib/utils'
import { useAffixes, useGuides, useReadings, useSections } from './api'
import { BookMap } from './book-map'
import { BookSize } from './book-size'
import { groupSections } from './groups'
import { Guides } from './guides'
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
        className={cn('mt-6 h-12 text-base md:text-base', isSearching ? 'mb-5' : 'mb-8')}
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
  const hasStories = useHasStories()
  const loading = [sections, terms, useReadings(), summary, useAffixes(), useGuides()]
  return (
    <Steady until={loading}>
      <WordTools />
      <QueryState query={sections}>
        {(data) =>
          data.length === 0 ? (
            <EmptyState to="/import" action="匯入單字檔和音檔">
              還沒有單字
            </EmptyState>
          ) : (
            <BookMap groups={groupSections(data)} hasStories={hasStories} />
          )
        }
      </QueryState>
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
    </Steady>
  )
}
