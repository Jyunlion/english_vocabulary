import { useQuery } from '@tanstack/react-query'
import { QueryState } from '@/components/query-state'
import { allMeanings } from '@/lib/book'
import { baseForms } from '@/lib/glosses'
import { useLookupPlace } from '@/lib/lookup-place'
import { senseHere, type Passage } from '@/lib/sense-here'
import { StartsOpenContext } from '@/lib/starts-open'
import { useClipPlayer, type ClipPlayer } from '@/lib/use-clip-player'
import { searchQuery, type SearchResult } from './api'
import { PlayButton } from '@/components/word/play-button'
import { ReadAloudButton } from '@/components/word/read-aloud-button'
import { LookupPanel } from '@/components/word/lookup-panel'
import { WordGlance } from './word-glance'
import { WordItem } from './word-item'

const mostShown = 3

export type Tapped = { spelled: string; passage: Passage }

export function WordLookup({ text, tapped, onClose }: { text: string; tapped?: Tapped; onClose: () => void }) {
  const player = useClipPlayer()
  const isBeside = useLookupPlace() !== null
  const results = useQuery(searchQuery(text))
  const found = results.data && !results.data.similar ? closestFirst(oncePerHeadword(results.data.words), text).slice(0, mostShown) : []
  const [first, ...others] = found
  const title = first?.via?.term ?? first?.headword ?? text
  const isTapped = title.toLowerCase() === text.toLowerCase()
  const hereIn = ({ via, senses }: SearchResult) => tapped && senseHere(tapped.spelled, via?.meaning ?? allMeanings(senses), tapped.passage)
  return (
    <LookupPanel text={text} title={title} tappedForm={isTapped ? undefined : text} speaker={first && <Speaker word={first} player={player} />} onClose={onClose}>
      <QueryState query={results}>
        {() =>
          first ? (
            <>
              <StartsOpenContext value={isBeside}>
                <WordGlance word={first} here={hereIn(first)} player={player} />
              </StartsOpenContext>
              {others.length > 0 && (
                <ul className="border-t">
                  {others.map((word) => (
                    <li key={word.id} className="border-b last:border-b-0">
                      <WordItem word={word} here={word.via ? null : hereIn(word)} affix={word.affix} part={word.part} via={word.via} player={player} />
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <p className="pb-6">這個字在書裡沒有單獨的解釋。</p>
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

function Speaker({ word: { via, headword, track, audio }, player }: { word: SearchResult; player: ClipPlayer }) {
  if (via) return <ReadAloudButton text={via.term} label="聽這個字" isIconOnly />
  return <PlayButton player={player} track={track} clip={audio} label={`播放 ${headword} 的發音`} />
}

function closestFirst(words: SearchResult[], text: string) {
  const forms = [text, ...baseForms(text)].map((form) => form.toLowerCase())
  function distance({ headword, via }: SearchResult) {
    if (!via) return forms.includes(headword.toLowerCase()) ? 0 : 3
    return via.relation === 'derivative' ? 1 : 2
  }
  return [...words].sort((a, b) => distance(a) - distance(b))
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
