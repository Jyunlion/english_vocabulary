import { useState } from 'react'
import { ArrowRight, Bookmark, ChevronDown } from 'lucide-react'
import { BackLink } from '@/components/back-link'
import { QueryState } from '@/components/query-state'
import { SearchField } from '@/components/search-field'
import { WholePieces } from '@/components/whole-pieces'
import { Button } from '@/components/ui/button'
import { useReadings } from './api'
import { EmptyToStory } from './empty-to-story'
import { ListTitle } from './list-title'
import { KeptSentenceList } from './kept-sentence-list'
import { sentencesNamed, useKeptSentences } from './kept-sentences'

const fewestToSearch = 6
const shownAtFirst = 30

export function KeptSentencesPage() {
  const kept = useKeptSentences()
  const { data: readings = [] } = useReadings()
  const [text, setText] = useState('')
  const [showsAll, setShowsAll] = useState(false)
  return (
    <>
      <BackLink to="/book" label="全書" />
      <ListTitle count={kept.data?.length} unit="句">留下來的句子</ListTitle>
      <QueryState query={kept}>
        {(sentences) => {
          const isSearching = text.trim().length > 1
          const found = isSearching ? sentencesNamed(sentences, text, readings) : sentences
          const shown = showsAll ? found : found.slice(0, shownAtFirst)
          return (
            <>
              {(sentences.length >= fewestToSearch || text !== '') && (
                <SearchField label="搜尋留下來的句子" placeholder="英文、中文或出處" className="mb-4 lg:max-w-[39.5rem]" value={text} onChange={setText} />
              )}
              {isSearching && shown.length === 0 && <p role="status">沒有找到「{text.trim()}」。</p>}
              <KeptSentenceList key={isSearching ? text.trim() : ''} sentences={shown} isSplit namesSource={isSearching} />
              {sentences.length === 0 && (
                <div className="mt-6">
                  <EmptyToStory>
                    <span aria-hidden className="mb-4 -ml-1.5 flex items-center gap-3">
                      <Bookmark className="size-10" strokeWidth={1.75} />
                      <ArrowRight className="size-6 text-muted-foreground" />
                      <Bookmark className="size-10 fill-current" strokeWidth={1.75} />
                    </span>
                    <WholePieces>按句子旁的書籤，留在這裡</WholePieces>
                  </EmptyToStory>
                </div>
              )}
              {shown.length < found.length && (
                <Button variant="outline" className="mt-4 h-12 text-base" onClick={() => setShowsAll(true)}>
                  看其他 {found.length - shown.length} 句
                  <ChevronDown aria-hidden className="size-5" />
                </Button>
              )}
            </>
          )
        }}
      </QueryState>
    </>
  )
}
