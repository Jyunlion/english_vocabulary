import { Fragment } from 'react'
import { splitByFocus, type Marked } from '@/lib/book'

export function Highlighted({ example }: { example: Marked }) {
  return splitByFocus(example).map(({ text, isFocus }, index) =>
    isFocus ? (
      <strong key={index} className="underline decoration-2 underline-offset-4">
        {text}
      </strong>
    ) : (
      <Fragment key={index}>{text}</Fragment>
    ),
  )
}
