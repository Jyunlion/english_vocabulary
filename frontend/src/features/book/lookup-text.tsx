import { GlossedText } from '@/components/word/glossed-text'
import { splitByFocus, splitTrailingMarks } from '@/lib/book'
import { baseForms, type Glosses } from '@/lib/glosses'
import { cn } from '@/lib/utils'
import { lookupText, type Paragraph } from './api'

type Props = { paragraph: Paragraph; glosses: Glosses; notLearned?: Set<string>; forgotten?: Set<string>; onLookup: (text: string, spelled: string) => void; onPlainLookup: (word: string) => void }

export const bookWordLine = 'underline decoration-muted-foreground/80 decoration-1 underline-offset-[0.3em] hover:decoration-2 hover:decoration-foreground'
export const notLearnedLine = 'decoration-dashed'
export const forgottenLine = 'font-bold decoration-foreground decoration-2'

export function LookupText({ paragraph, glosses, notLearned, forgotten, onLookup, onPlainLookup }: Props) {
  return splitByFocus(paragraph).map(({ text, isFocus }, index, pieces) =>
    isFocus ? (
      <span key={index} className="whitespace-nowrap">
        <button
          type="button"
          className={cn(
            'cursor-pointer rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
            bookWordLine,
            isOneOf(notLearned, lookupText(text)) && notLearnedLine,
            isOneOf(forgotten, lookupText(text)) && forgottenLine,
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

function isOneOf(headwords: Set<string> | undefined, text: string) {
  if (!headwords || headwords.size === 0) return false
  return [text, ...baseForms(text)].some((form) => headwords.has(form))
}
