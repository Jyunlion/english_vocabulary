import { Fragment } from 'react'
import { splitByFocus, type Example } from '@/lib/book'

export function SentencePrompt({ example }: { example: Example }) {
  return (
    <div>
      <p lang="en" className="text-2xl leading-relaxed whitespace-pre-line">
        {splitByFocus(example).map(({ text, isFocus }, index) =>
          isFocus ? (
            <span key={index} role="img" aria-label={`空格，${text[0]} 開頭`} className="mx-1 inline-block w-20 border-b-2 border-foreground">
              {text[0]}
            </span>
          ) : (
            <Fragment key={index}>{text}</Fragment>
          ),
        )}
      </p>
      <p className="mt-3 text-lg whitespace-pre-line">{example.translation}</p>
    </div>
  )
}
