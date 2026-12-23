import { Fragment } from 'react'

const plainWords = /([A-Za-z]+)/

type Props = { text: string; glosses: Record<string, string>; onLookup: (word: string) => void }

export function GlossedText({ text, glosses, onLookup }: Props) {
  return text.split(plainWords).map((piece, index) =>
    glosses[piece.toLowerCase()] ? (
      <span key={index} onClick={() => onLookup(piece)}>
        {piece}
      </span>
    ) : (
      <Fragment key={index}>{piece}</Fragment>
    ),
  )
}
