import { Fragment } from 'react'
import { LetterSlots } from '@/components/word/letter-slots'
import { ReservedText } from '@/components/word/reserved-text'
import { articleBeforeBlank, splitByFocus, type Example } from '@/lib/book'
import { cn } from '@/lib/utils'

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

type BlankedSentenceProps = { example: Sentence; showsFirstLetter?: boolean; candidates?: string[]; isFilled?: boolean }

export function BlankedSentence({ example, showsFirstLetter = false, candidates = [], isFilled = false }: BlankedSentenceProps) {
  const pieces = splitByFocus(example)
  return (
    <p lang="en" className={cn('text-[clamp(1.25rem,min(7.2vw,3.6dvh),2.25rem)] whitespace-pre-line', showsFirstLetter ? 'leading-relaxed short:leading-normal' : 'leading-normal')}>
      {pieces.map(({ text, isFocus }, index) => {
        const next = pieces[index + 1]
        if (!isFocus) {
          const unmarked = pieces[index - 1]?.isFocus ? text.slice(leadingMarks(text).length) : text
          return <Fragment key={index}>{next?.isFocus && !showsFirstLetter ? <BeforeBlank text={unmarked} isFilled={isFilled} /> : unmarked}</Fragment>
        }
        return (
          <span key={index} className="whitespace-nowrap">
            {showsFirstLetter ? <LetterSlots text={text} /> : <Blank answer={text} candidates={candidates} isFilled={isFilled} />}
            {next && !next.isFocus && leadingMarks(next.text)}
          </span>
        )
      })}
    </p>
  )
}

function BeforeBlank({ text, isFilled }: { text: string; isFilled: boolean }) {
  const found = articleBeforeBlank(text)
  if (!found) return text
  return (
    <>
      {found.before}
      <span className="inline-grid">
        <span className="[grid-area:1/1]">{isFilled ? found.article : found.hidden}</span>
        <ReservedText className="[grid-area:1/1]">{found.hidden}</ReservedText>
      </span>{' '}
    </>
  )
}

function Blank({ answer, candidates, isFilled }: { answer: string; candidates: string[]; isFilled: boolean }) {
  const widths = candidates.length > 0 ? [...new Set([...candidates, answer])] : []
  return (
    <span className="mx-1 inline-grid min-w-20 justify-items-center border-b-2 border-foreground">
      {isFilled ? (
        <strong className="[grid-area:1/1]">{answer}</strong>
      ) : (
        <span role="img" aria-label="空格" className="[grid-area:1/1]">
          {'\u00a0'}
        </span>
      )}
      {widths.map((term) => (
        <ReservedText key={term} className="font-bold [grid-area:1/1]">
          {term}
        </ReservedText>
      ))}
    </span>
  )
}
