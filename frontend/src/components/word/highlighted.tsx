import { Fragment } from 'react'
import { GlossedText } from '@/components/word/glossed-text'
import { splitByFocus, type Marked } from '@/lib/book'
import type { Glosses } from '@/lib/glosses'

type Props = { example: Marked; glosses?: Glosses; onLookup?: (word: string) => void }

export function Highlighted({ example, glosses, onLookup }: Props) {
  return splitByFocus(example).map(({ text, isFocus }, index) => {
    if (isFocus) {
      return (
        <strong key={index} className="underline decoration-2 underline-offset-4">
          {text}
        </strong>
      )
    }
    if (glosses && onLookup) return <GlossedText key={index} text={text} glosses={glosses} onLookup={onLookup} />
    return <Fragment key={index}>{text}</Fragment>
  })
}
