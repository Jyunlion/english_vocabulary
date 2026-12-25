import { GlossedText } from '@/components/word/glossed-text'
import { splitByFocus, splitTrailingMarks } from '@/lib/book'
import { baseForms, type Glosses } from '@/lib/glosses'
import { cn } from '@/lib/utils'
import { lookupText, type Paragraph } from './api'

type Props = { paragraph: Paragraph; glosses: Glosses; notLearned?: Set<string>; onLookup: (text: string, spelled: string) => void; onPlainLookup: (word: string) => void }

export function LookupText({ paragraph, glosses, notLearned, onLookup, onPlainLookup }: Props) {
  return splitByFocus(paragraph).map(({ text, isFocus }, index, pieces) =>
    isFocus ? (
      <span key={index} className="whitespace-nowrap">
        <button
          type="button"
          className={cn(
            'cursor-pointer rounded-sm font-bold underline decoration-2 underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
            notLearned && isOneOf(notLearned, lookupText(text)) && 'decoration-dashed',
          )}
          onClick={() => onLookup(lookupText(text), text)}
        >
          {text}
        </button>
        {splitTrailingMarks(pieces[index + 1]?.text ?? '').marks}
      </span>
    ) : (
      <GlossedText key={index} text={index > 0 ? splitTrailingMarks(text).rest : text} glosses={glosses} onLookup={onPlainLookup} />
    ),
  )
}

function isOneOf(headwords: Set<string>, text: string) {
  return [text, ...baseForms(text)].some((form) => headwords.has(form))
}
