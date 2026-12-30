import { type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { Check, X } from 'lucide-react'
import { Link } from 'react-router'
import { KeyHint } from '@/components/key-hint'
import { RevealButton } from '@/components/reveal-button'
import { Button } from '@/components/ui/button'
import { KeepSentenceButton } from '@/components/word/keep-sentence-button'
import { ReservedText } from '@/components/word/reserved-text'
import type { Sentence } from '@/features/book/kept-sentences'
import { useDoubleTap, useDoubleTapGuard } from '@/lib/use-double-tap'
import { cn } from '@/lib/utils'

export const roundFooter = 'sticky bottom-0 z-2 bg-background px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-8'

export const footerButton = 'h-auto min-h-14 flex-1 basis-20 px-2 py-2 text-lg whitespace-normal'

type FinishedLinkProps = { to: string; variant: 'default' | 'outline'; onClick?: (event: MouseEvent) => void; children: ReactNode }

export function FinishedLink({ to, variant, onClick, children }: FinishedLinkProps) {
  const isDoubleTap = useDoubleTap(null)
  return (
    <Button asChild variant={variant} className={footerButton}>
      <Link to={to} onClick={(event) => (isDoubleTap(event) ? event.preventDefault() : onClick?.(event))}>
        {children}
      </Link>
    </Button>
  )
}

type QuestionStageProps = { question: ReactNode; answers: ReactNode }

export function QuestionStage({ question, answers }: QuestionStageProps) {
  return (
    <div className="flex flex-1 flex-col overflow-x-clip sideways:grid sideways:grid-cols-2">
      <section className="@container flex min-w-0 flex-1 flex-col bg-field px-5 py-[clamp(0.75rem,2.8dvh,1.5rem)] before:flex-2 after:flex-3 sm:px-8">{question}</section>
      <div className="px-5 py-[clamp(0.625rem,2.3dvh,1.25rem)] sideways:self-center sm:px-8">{answers}</div>
    </div>
  )
}

export function QuestionLine({ className, children }: { className?: string; children: string }) {
  return <span className={cn('mt-4 block text-lg text-muted-foreground compact:mt-2', className)}>{children}</span>
}

type SentenceHintProps = { sentence: Sentence; isShown: boolean; isAnswered: boolean; onShown: () => void }

export function SentenceHint({ sentence, isShown, isAnswered, onShown }: SentenceHintProps) {
  return (
    <div className={cn('relative mt-1 min-h-11', isAnswered && !isShown && 'group-data-[reason=above]/stage:mt-0 group-data-[reason=above]/stage:min-h-0 group-data-[reason=beside]/stage:mt-0 group-data-[reason=beside]/stage:min-h-0')}>
      {isShown ? (
        <p className="pt-2 pr-11 text-lg">{sentence.translation}</p>
      ) : (
        <SpentWhenAnswered isAnswered={isAnswered}>
          <RevealButton className="self-start" onClick={onShown}>
            看句子的中文
          </RevealButton>
        </SpentWhenAnswered>
      )}
      {isAnswered && <KeepSentenceButton sentence={sentence} className={cn('absolute -right-3', isShown ? 'top-0' : 'bottom-0')} />}
    </div>
  )
}

export function SpentWhenAnswered({ isAnswered, children }: { isAnswered: boolean; children: ReactNode }) {
  return (
    <div inert={isAnswered} aria-hidden={isAnswered || undefined} className={cn('flex flex-col', isAnswered && 'invisible group-data-[reason=above]/stage:hidden group-data-[reason=beside]/stage:hidden')}>
      {children}
    </div>
  )
}

const twoColumnsWhenWordsFit = 'grid-cols-[repeat(auto-fit,minmax(min(100%,max(40%,var(--longest)+4.5rem)),1fr))] [@media(hover:hover)]:grid-cols-[repeat(auto-fit,minmax(min(100%,max(40%,var(--longest)+6.5rem)),1fr))]'

const wideLetterExtra = 0.6

function widthInDigits(term: string) {
  const wideLetters = term.match(/[mw]/gi)?.length ?? 0
  return term.length + wideLetters * wideLetterExtra
}

type OptionListProps = { terms: string[]; areShort?: boolean; children: (term: string, index: number) => ReactNode }

export function OptionList({ terms, areShort = false, children }: OptionListProps) {
  const longest = Math.max(...terms.map(widthInDigits))
  return (
    <ul style={{ '--longest': `${longest}ch` } as CSSProperties} className={cn('grid gap-[clamp(0.5rem,1dvh,0.75rem)] group-data-[tight=true]/stage:gap-1 text-lg font-medium sideways:grid-cols-[minmax(0,1fr)]', areShort ? twoColumnsWhenWordsFit : 'grid-cols-[minmax(0,1fr)]')}>
      {terms.map((term, index) => (
        <li key={term}>
          {children(term, index)}
        </li>
      ))}
    </ul>
  )
}

const optionBox = 'flex h-auto min-h-[clamp(2.75rem,5.7dvh,3.5rem)] w-full items-center justify-start gap-3 rounded-md border px-4 py-2 text-left text-lg font-medium whitespace-normal sm:px-5'

const quietOption = 'border-transparent text-muted-foreground group-data-[tight=true]/stage:min-h-7 group-data-[tight=true]/stage:py-0 group-data-[tight=true]/stage:text-base group-data-[tight=true]/stage:leading-snug'

export type OptionResult = { isAnswer: boolean; isChosen: boolean }
type AnswerOptionProps = { index: number; lang?: string; note?: string; noteLang?: string; result: OptionResult | null; onChosen: () => void; children: string }

export function AnswerOption({ index, lang, note, noteLang, result, onChosen, children }: AnswerOptionProps) {
  const unlessDoubleTap = useDoubleTapGuard(null)
  const isQuiet = result !== null && !result.isAnswer && !result.isChosen
  const content = (
    <>
      <KeyHint className={cn(result && 'invisible')}>{index + 1}</KeyHint>
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3">
        <span lang={lang} className="min-w-0 wrap-anywhere">
          {children}
        </span>
        {note && (
          <span lang={noteLang} className={cn('min-w-0 text-base leading-snug font-normal wrap-anywhere', noteLang ? 'flex-auto' : 'flex-[1_1_6rem]')}>
            {result ? note : <ReservedText>{note}</ReservedText>}
          </span>
        )}
      </span>
      {result?.isAnswer ? (
        <Check aria-label="正確答案" className="size-6 shrink-0" />
      ) : result?.isChosen ? (
        <X aria-label="你選的" className="size-6 shrink-0 text-destructive" />
      ) : (
        <span className="size-6 shrink-0" />
      )}
    </>
  )
  if (!result) {
    return (
      <Button variant="outline" className={optionBox} onClick={unlessDoubleTap(onChosen)}>
        {content}
      </Button>
    )
  }
  return (
    <div className={cn(optionBox, isQuiet ? quietOption : 'bg-background shadow-xs dark:bg-input/30', result.isAnswer && 'border-foreground ring-1 ring-foreground', result.isChosen && !result.isAnswer && 'border-destructive')}>{content}</div>
  )
}
