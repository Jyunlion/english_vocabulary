import { useState } from 'react'
import { BackLink } from '@/components/back-link'
import { QueryState } from '@/components/query-state'
import { Input } from '@/components/ui/input'
import { KeptSentenceList } from './kept-sentence-list'
import { sentencesNamed, useKeptSentences } from './kept-sentences'

const fewestToSearch = 6

export function KeptSentencesPage() {
  const kept = useKeptSentences()
  const [text, setText] = useState('')
  return (
    <>
      <BackLink to="/book" label="全書" />
      <h1 className="text-3xl font-bold">留下來的句子</h1>
      <QueryState query={kept}>
        {(sentences) => {
          const isSearching = text.trim().length > 1
          const shown = isSearching ? sentencesNamed(sentences, text) : sentences
          return (
            <>
              <p className="mt-3 mb-6">{sentences.length === 0 ? '還沒有留下句子。在例句或短文旁邊按書籤，就會放在這裡，寫信或開會前打開就找得到。' : '再按一次書籤就不留了。'}</p>
              {sentences.length >= fewestToSearch && (
                <Input
                  type="search"
                  aria-label="搜尋留下來的句子"
                  placeholder="搜尋英文、中文或出處"
                  autoCapitalize="none"
                  autoComplete="off"
                  spellCheck={false}
                  className="mb-6 h-12 text-base md:text-base"
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                />
              )}
              {isSearching && shown.length === 0 && <p role="status">沒有找到「{text.trim()}」。</p>}
              {shown.length > 0 && <KeptSentenceList sentences={shown} />}
            </>
          )
        }}
      </QueryState>
    </>
  )
}
