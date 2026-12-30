import { Fragment } from 'react'
import { GlossedText } from '@/components/word/glossed-text'
import { splitByMarks, type Marked } from '@/lib/book'
import type { Glosses } from '@/lib/glosses'
import { cn } from '@/lib/utils'

type Props = { example: Marked; glosses?: Glosses; stressesPhrase?: boolean; onLookup?: (word: string) => void }

export function Highlighted({ example, glosses, stressesPhrase = false, onLookup }: Props) {
  const hasUnderlines = (example.underlines ?? []).length > 0
  return splitByMarks(example).map(({ text, isFocus, isUnderlined, isInPhrase }, index) => {
    const plain = glosses && onLookup && !isFocus ? <GlossedText text={text} glosses={glosses} onLookup={onLookup} /> : text
    const content = isFocus ? <strong className={cn(!hasUnderlines && 'underline decoration-2 underline-offset-4')}>{text}</strong> : plain
    if (isUnderlined) {
      return (
        <span key={index} className={cn('underline decoration-2 underline-offset-4', stressesPhrase && isInPhrase && 'font-bold')}>
          {content}
        </span>
      )
    }
    return <Fragment key={index}>{content}</Fragment>
  })
}
