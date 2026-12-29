import { useState } from 'react'
import { Bookmark, ChevronDown } from 'lucide-react'
import { BackLink } from '@/components/back-link'
import { IconLine } from '@/components/icon-line'
import { QueryState } from '@/components/query-state'
import { SearchField } from '@/components/search-field'
import { Button } from '@/components/ui/button'
import { useReadings } from './api'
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
              {sentences.length === 0 && <IconLine Icon={Bookmark}>在例句或短文旁邊按書籤，就會放在這裡。</IconLine>}
              {sentences.length >= fewestToSearch && (
                <SearchField label="搜尋留下來的句子" placeholder="英文、中文或出處" className="mb-4 lg:max-w-[39.5rem]" value={text} onChange={setText} />
              )}
              {isSearching && shown.length === 0 && <p role="status">沒有找到「{text.trim()}」。</p>}
              <KeptSentenceList sentences={shown} isSplit namesSource={isSearching} />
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
