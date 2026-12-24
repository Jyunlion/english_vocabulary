import { Fragment } from 'react'
import { splitByFocus, type Example } from '@/lib/book'

const marksAfterWord = /^[^\sA-Za-z0-9]+/

function letterCount(text: string) {
  return text.match(/\p{L}/gu)?.length ?? 0
}

function leadingMarks(text: string) {
  return marksAfterWord.exec(text)?.[0] ?? ''
}

type Sentence = Pick<Example, 'text' | 'translation' | 'focus'>

export function SentencePrompt({ example }: { example: Sentence }) {
  const asked = splitByFocus(example).find(({ isFocus }) => isFocus)?.text ?? ''
  return (
    <div>
      <BlankedSentence example={example} showsFirstLetter />
      <p className="mt-3 text-lg whitespace-pre-line">{example.translation}</p>
      <p className="mt-3">空格裡有 {letterCount(asked)} 個字母。</p>
    </div>
  )
}

function withoutArticleHint({ text, focus }: Sentence) {
  return splitByFocus({ text, focus })
    .map((piece, index, pieces) => (pieces[index + 1]?.isFocus ? piece.text.replace(/\b(an?) $/i, (article) => `${article[0]}(n) `) : piece.text))
    .join('')
}

export function BlankedSentence({ example, showsFirstLetter = false }: { example: Sentence; showsFirstLetter?: boolean }) {
  const pieces = splitByFocus(showsFirstLetter ? example : { ...example, text: withoutArticleHint(example) })
  return (
    <p lang="en" className="text-2xl leading-relaxed whitespace-pre-line">
      {pieces.map(({ text, isFocus }, index) => {
        if (!isFocus) return <Fragment key={index}>{pieces[index - 1]?.isFocus ? text.slice(leadingMarks(text).length) : text}</Fragment>
        const next = pieces[index + 1]
        return (
          <span key={index} className="whitespace-nowrap">
            <span role="img" aria-label={showsFirstLetter ? `空格，${text[0]} 開頭` : '空格'} className="mx-1 inline-block w-20 border-b-2 border-foreground">
              {showsFirstLetter ? text[0] : '\u00a0'}
            </span>
            {next && !next.isFocus && leadingMarks(next.text)}
          </span>
        )
      })}
    </p>
  )
}
