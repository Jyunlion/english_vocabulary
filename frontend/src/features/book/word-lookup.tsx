import { useQuery } from '@tanstack/react-query'
import { QueryState } from '@/components/query-state'
import { allMeanings } from '@/lib/book'
import { useLookupPlace } from '@/lib/lookup-place'
import { senseHere, type Passage } from '@/lib/sense-here'
import { StartsOpenContext } from '@/lib/starts-open'
import { useClipPlayer } from '@/lib/use-clip-player'
import { searchQuery, type SearchResult } from './api'
import { LookupPanel } from '@/components/word/lookup-panel'
import { WordItem } from './word-item'

const mostShown = 3

export type Tapped = { spelled: string; passage: Passage }

export function WordLookup({ text, tapped, onClose }: { text: string; tapped?: Tapped; onClose: () => void }) {
  const player = useClipPlayer()
  const isBeside = useLookupPlace() !== null
  const results = useQuery(searchQuery(text))
  const found = results.data && !results.data.similar ? oncePerHeadword(results.data.words).slice(0, mostShown) : []
  const only = found.length === 1 ? found[0] : undefined
  const title = only?.headword ?? text
  const isNamedBelow = title === text || only?.via?.term === text
  return (
    <LookupPanel text={text} title={title} tappedForm={isNamedBelow ? undefined : text} onClose={onClose}>
      <QueryState query={results}>
        {() =>
          found.length === 0 ? (
            <p className="pb-6">這個字在書裡沒有單獨的解釋。</p>
          ) : (
            <ul className="border-t">
              {found.map((word, index) => (
                <li key={word.id} className="border-b last:border-b-0">
                  <StartsOpenContext value={isBeside && index === 0}>
                    <WordItem word={word} isTitled={word.headword === title} here={tapped && senseHere(tapped.spelled, allMeanings(word.senses), tapped.passage)} affix={word.affix} part={word.part} via={word.via} player={player} />
                  </StartsOpenContext>
                </li>
              ))}
            </ul>
          )
        }
      </QueryState>
      {player.failure && (
        <p role="alert" className="pb-4 text-destructive">
          {player.failure}
        </p>
      )}
    </LookupPanel>
  )
}

function oncePerHeadword(words: SearchResult[]) {
  const studiedFirst = [...words].sort((a, b) => Number(a.status === 'new') - Number(b.status === 'new'))
  const chosen = new Map<string, SearchResult>()
  for (const word of studiedFirst) {
    const headword = word.headword.toLowerCase()
    if (!chosen.has(headword)) chosen.set(headword, word)
  }
  return words.filter((word) => chosen.get(word.headword.toLowerCase()) === word)
}
