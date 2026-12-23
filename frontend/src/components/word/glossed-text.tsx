import { Fragment } from 'react'
import { meaningOf, type Glosses } from '@/lib/glosses'

const plainWords = /([A-Za-z]+)/

type Props = { text: string; glosses: Glosses; onLookup: (word: string) => void }

export function GlossedText({ text, glosses, onLookup }: Props) {
  return text.split(plainWords).map((piece, index) =>
    meaningOf(glosses, piece) ? (
      <span key={index} onClick={() => onLookup(piece)}>
        {piece}
      </span>
    ) : (
      <Fragment key={index}>{piece}</Fragment>
    ),
  )
}
