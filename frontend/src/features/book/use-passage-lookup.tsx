import { useState, type ReactNode } from 'react'
import { WordGloss } from '@/components/word/word-gloss'
import { meaningOf, useGlosses } from '@/lib/glosses'
import type { Paragraph } from './api'
import { LookupText } from './lookup-text'
import { WordLookup, type Tapped } from './word-lookup'

type Lookup = { text: string; passage?: Paragraph; tapped?: Tapped }

export function usePassageLookup() {
  const glosses = useGlosses()
  const [lookup, setLookup] = useState<Lookup | null>(null)
  const close = () => setLookup(null)

  function withLookup(paragraph: Paragraph): ReactNode {
    return (
      <LookupText
        paragraph={paragraph}
        glosses={glosses}
        onLookup={(text, spelled) => setLookup({ text, tapped: { spelled, passage: paragraph } })}
        onPlainLookup={(text) => setLookup({ text, passage: paragraph })}
      />
    )
  }

  const panel = lookup && (lookup.passage === undefined
    ? <WordLookup key={lookup.text} text={lookup.text} tapped={lookup.tapped} onClose={close} />
    : <WordGloss word={lookup.text} meaning={meaningOf(glosses, lookup.text)} passage={lookup.passage} onClose={close} />)

  return [withLookup, panel, close] as const
}
