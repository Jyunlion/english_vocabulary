import { Fragment } from 'react'
import { splitByFocus, type Example } from '@/lib/book'

const marksAfterWord = /^[^\sA-Za-z0-9]+/

function leadingMarks(text: string) {
  return marksAfterWord.exec(text)?.[0] ?? ''
}

export function SentencePrompt({ example }: { example: Pick<Example, 'text' | 'translation' | 'focus'> }) {
  return (
    <div>
      <p lang="en" className="text-2xl leading-relaxed whitespace-pre-line">
        {splitByFocus(example).map(({ text, isFocus }, index, pieces) => {
          if (!isFocus) return <Fragment key={index}>{pieces[index - 1]?.isFocus ? text.slice(leadingMarks(text).length) : text}</Fragment>
          const next = pieces[index + 1]
          return (
            <span key={index} className="whitespace-nowrap">
              <span role="img" aria-label={`空格，${text[0]} 開頭`} className="mx-1 inline-block w-20 border-b-2 border-foreground">
                {text[0]}
              </span>
              {next && !next.isFocus && leadingMarks(next.text)}
            </span>
          )
        })}
      </p>
      <p className="mt-3 text-lg whitespace-pre-line">{example.translation}</p>
    </div>
  )
}
