import { Fragment } from 'react'
import { LetterSlots } from '@/components/word/letter-slots'
import { hideArticle, splitByFocus, type Example } from '@/lib/book'

const marksAfterWord = /^[^\sA-Za-z0-9]+/

function leadingMarks(text: string) {
  return marksAfterWord.exec(text)?.[0] ?? ''
}

type Sentence = Pick<Example, 'text' | 'translation' | 'focus'>

export function SentencePrompt({ example }: { example: Sentence }) {
  return (
    <div>
      <BlankedSentence example={example} showsFirstLetter />
      <p className="mt-4 text-lg whitespace-pre-line short:mt-2">{example.translation}</p>
    </div>
  )
}

function withoutArticleHint({ text, focus }: Sentence) {
  return splitByFocus({ text, focus })
    .map((piece, index, pieces) => (pieces[index + 1]?.isFocus ? hideArticle(piece.text) : piece.text))
    .join('')
}

export function BlankedSentence({ example, showsFirstLetter = false }: { example: Sentence; showsFirstLetter?: boolean }) {
  const pieces = splitByFocus(showsFirstLetter ? example : { ...example, text: withoutArticleHint(example) })
  return (
    <p lang="en" className="text-[clamp(1.25rem,min(7.2vw,3.6dvh),2.25rem)] leading-relaxed whitespace-pre-line short:leading-normal">
      {pieces.map(({ text, isFocus }, index) => {
        if (!isFocus) return <Fragment key={index}>{pieces[index - 1]?.isFocus ? text.slice(leadingMarks(text).length) : text}</Fragment>
        const next = pieces[index + 1]
        return (
          <span key={index} className="whitespace-nowrap">
            {showsFirstLetter ? (
              <LetterSlots text={text} />
            ) : (
              <span role="img" aria-label="空格" className="mx-1 inline-block w-20 border-b-2 border-foreground">
                {'\u00a0'}
              </span>
            )}
            {next && !next.isFocus && leadingMarks(next.text)}
          </span>
        )
      })}
    </p>
  )
}
