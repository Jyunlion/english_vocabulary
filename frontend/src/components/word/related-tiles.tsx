import { Fragment, useState } from 'react'
import { RevealButton } from '@/components/reveal-button'
import { groupRelated, relationLabel, type Word } from '@/lib/book'
import { meaningOf, useGlosses } from '@/lib/glosses'

const firstShown = 3

type Group = ReturnType<typeof groupRelated>[number]

export function RelatedTiles({ word, onLookup }: { word: Word; onLookup: (term: string, meaning: string) => void }) {
  const [showsAll, setShowsAll] = useState(false)
  const related = groupRelated(word.related)
  if (related.length === 0) return null
  const shown = showsAll || related.length === firstShown + 1 ? related : related.slice(0, firstShown)
  return (
    <div className="mb-1 flex flex-wrap gap-2">
      {shown.map((group, index) => (
        <Fragment key={`${group.relation}-${group.term}`}>
          {shown[index - 1]?.relation !== group.relation && <span className="flex min-h-11 items-center text-muted-foreground">{relationLabel[group.relation]}</span>}
          <Tile group={group} onLookup={onLookup} />
        </Fragment>
      ))}
      {shown.length < related.length && (
        <RevealButton className="ml-0 px-2" onClick={() => setShowsAll(true)}>
          再看 {related.length - shown.length} 個
        </RevealButton>
      )}
    </div>
  )
}

function Tile({ group: { term, senses }, onLookup }: { group: Group; onLookup: (term: string, meaning: string) => void }) {
  const glosses = useGlosses()
  return (
    <div className="relative min-h-11 max-w-full bg-muted px-3 py-2 leading-snug hover:bg-field has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50">
      <button
        type="button"
        lang="en"
        className="mr-2 text-left font-bold wrap-anywhere outline-none after:absolute after:inset-0"
        onClick={() => onLookup(term, senses.map(({ meaning }) => meaning).filter(Boolean).join('；'))}
      >
        {term}
      </button>
      {senses.map(({ partOfSpeech, meaning }, index) => (
        <span key={index} className="mr-2 last:mr-0">
          {partOfSpeech && <span className="mr-1 text-muted-foreground">{partOfSpeech}</span>}
          {meaning || meaningOf(glosses, term)}
        </span>
      ))}
    </div>
  )
}
