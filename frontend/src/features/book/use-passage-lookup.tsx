import { useState, type ReactNode } from 'react'
import { WordGloss } from '@/components/word/word-gloss'
import { meaningOf, useGlosses } from '@/lib/glosses'
import type { Paragraph } from './api'
import { LookupText } from './lookup-text'
import { sentenceWith } from './saved-words'
import { WordLookup } from './word-lookup'

type Lookup = { text: string; sentence?: string }

export function usePassageLookup() {
  const glosses = useGlosses()
  const [lookup, setLookup] = useState<Lookup | null>(null)
  const close = () => setLookup(null)

  function withLookup(paragraph: Paragraph): ReactNode {
    return (
      <LookupText
        paragraph={paragraph}
        glosses={glosses}
        onLookup={(text) => setLookup({ text })}
        onPlainLookup={(text) => setLookup({ text, sentence: sentenceWith(paragraph.text, text) })}
      />
    )
  }

  const panel = lookup && (lookup.sentence === undefined
    ? <WordLookup key={lookup.text} text={lookup.text} onClose={close} />
    : <WordGloss word={lookup.text} meaning={meaningOf(glosses, lookup.text)} sentence={lookup.sentence} onClose={close} />)

  return [withLookup, panel, close] as const
}
