import { useState } from 'react'
import { Bookmark } from 'lucide-react'
import { BackLink } from '@/components/back-link'
import { IconLine } from '@/components/icon-line'
import { QueryState } from '@/components/query-state'
import { Input } from '@/components/ui/input'
import { ListTitle } from './list-title'
import { KeptSentenceList } from './kept-sentence-list'
import { sentencesNamed, useKeptSentences } from './kept-sentences'

const fewestToSearch = 6

export function KeptSentencesPage() {
  const kept = useKeptSentences()
  const [text, setText] = useState('')
  return (
    <>
      <BackLink to="/book" label="全書" />
      <ListTitle count={kept.data?.length} unit="句">留下來的句子</ListTitle>
      <QueryState query={kept}>
        {(sentences) => {
          const isSearching = text.trim().length > 1
          const shown = isSearching ? sentencesNamed(sentences, text) : sentences
          return (
            <>
              {sentences.length === 0 && <IconLine Icon={Bookmark}>在例句或短文旁邊按書籤，就會放在這裡。</IconLine>}
              {sentences.length >= fewestToSearch && (
                <Input
                  type="search"
                  aria-label="搜尋留下來的句子"
                  placeholder="搜尋英文、中文或出處"
                  autoCapitalize="none"
                  autoComplete="off"
                  spellCheck={false}
                  className="mb-4 h-12 text-base md:text-base lg:max-w-[39.5rem]"
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                />
              )}
              {isSearching && shown.length === 0 && <p role="status">沒有找到「{text.trim()}」。</p>}
              {shown.length > 0 && <KeptSentenceList sentences={shown} isSplit />}
            </>
          )
        }}
      </QueryState>
    </>
  )
}
