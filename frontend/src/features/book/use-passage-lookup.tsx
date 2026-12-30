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

  function withLookup(paragraph: Paragraph, shown = paragraph.text): ReactNode {
    return (
      <LookupText
        paragraph={{ ...paragraph, text: shown }}
        glosses={glosses}
        onLookup={(text, spelled) => setLookup({ text, tapped: { spelled, passage: paragraph } })}
        onPlainLookup={(text) => setLookup({ text, passage: paragraph })}
      />
    )
  }

  function panelOf({ text, passage, tapped }: Lookup) {
    if (passage === undefined) return <WordLookup key={text} text={text} tapped={tapped} onClose={close} />
    return <WordGloss word={text} meaning={meaningOf(glosses, text)} passage={passage} onBookWord={(headword) => setLookup({ text: headword.toLowerCase(), tapped: { spelled: text, passage } })} onClose={close} />
  }

  const panel = lookup && panelOf(lookup)

  return [withLookup, panel, close] as const
}
