import { Fragment } from 'react'
import type { Glosses } from '@/lib/glosses'

const plainWords = /(\p{L}+(?:['’]\p{L}+)*)/u

type Props = { text: string; glosses: Glosses; onLookup: (word: string) => void }

export function GlossedText({ text, glosses, onLookup }: Props) {
  if (Object.keys(glosses).length === 0) return text
  return text.split(plainWords).map((piece, index) =>
    index % 2 === 1 ? (
      <span key={index} onClick={() => onLookup(piece)}>
        {piece}
      </span>
    ) : (
      <Fragment key={index}>{piece}</Fragment>
    ),
  )
}
