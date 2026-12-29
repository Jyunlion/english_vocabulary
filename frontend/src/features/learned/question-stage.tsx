import { useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode, type RefObject } from 'react'
import { Check, ChevronDown, X } from 'lucide-react'
import { Link } from 'react-router'
import { KeyHint } from '@/components/key-hint'
import { RevealButton } from '@/components/reveal-button'
import { Button } from '@/components/ui/button'
import { KeepSentenceButton } from '@/components/word/keep-sentence-button'
import { ReservedText } from '@/components/word/reserved-text'
import type { Sentence } from '@/features/book/kept-sentences'
import { canMove } from '@/lib/motion'
import { useDoubleTap, useDoubleTapGuard } from '@/lib/use-double-tap'
import { cn } from '@/lib/utils'
import { VerdictMark } from './verdict'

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

type QuestionStageProps = { question: ReactNode; answers: ReactNode; explanation?: ReactNode; isStacked?: boolean }

export function QuestionStage({ question, answers, explanation, isStacked = false }: QuestionStageProps) {
  const holdsStill = explanation !== undefined
  return (
    <div className={cn('flex flex-1 flex-col overflow-x-clip', holdsStill && 'bg-field', !isStacked && 'sideways:grid sideways:grid-cols-2', !isStacked && holdsStill && 'sideways:grid-rows-[auto_1fr]')}>
      <div className={cn('flex flex-1 flex-col sideways:contents', holdsStill && 'flex-none', holdsStill && !isStacked && 'min-h-[calc(100dvh-4.25rem-max(34dvh,13rem))]')}>
        <section className={cn('@container flex min-w-0 flex-1 flex-col bg-field px-5 py-[clamp(0.75rem,2.8dvh,1.5rem)] before:flex-2 after:flex-3 sm:px-8', holdsStill && 'pb-1 sideways:self-start')}>{question}</section>
        <div className={cn('px-5 py-[clamp(0.625rem,2.3dvh,1.25rem)] sideways:col-start-2 sideways:row-start-1 sm:px-8', holdsStill ? 'sideways:row-span-2' : 'sideways:self-center')}>{answers}</div>
      </div>
      {holdsStill && <div className={cn('flex-1 px-5 pt-5 pb-6 sideways:pt-1 sm:px-8', explanation ? 'arrives bg-background sideways:bg-transparent' : 'min-h-22')}>{explanation}</div>}
    </div>
  )
}

export function QuestionLine({ className, children }: { className?: string; children: string }) {
  return <span className={cn('mt-4 block text-lg text-muted-foreground short:mt-2', className)}>{children}</span>
}

type SentenceHintProps = { sentence: Sentence; isShown: boolean; isAnswered: boolean; onShown: () => void }

export function SentenceHint({ sentence, isShown, isAnswered, onShown }: SentenceHintProps) {
  return (
    <div className="relative mt-1 min-h-11">
      {isShown ? (
        <p className="pt-2 pr-11 text-lg">{sentence.translation}</p>
      ) : (
        <SpentWhenAnswered isAnswered={isAnswered}>
          <RevealButton className="self-start" onClick={onShown}>
            看句子的中文
          </RevealButton>
        </SpentWhenAnswered>
      )}
      {isAnswered && <KeepSentenceButton sentence={sentence} className="absolute top-0 -right-3" />}
    </div>
  )
}

export function SpentWhenAnswered({ isAnswered, children }: { isAnswered: boolean; children: ReactNode }) {
  return (
    <div inert={isAnswered} aria-hidden={isAnswered || undefined} className={cn('flex flex-col', isAnswered && 'invisible')}>
      {children}
    </div>
  )
}

type OptionListProps = { terms: string[]; areShort?: boolean; children: (term: string, index: number) => ReactNode }

export function OptionList({ terms, areShort = false, children }: OptionListProps) {
  return (
    <ul className={cn('grid gap-[clamp(0.5rem,1.4dvh,0.75rem)] sideways:grid-cols-[minmax(0,1fr)]', areShort ? 'grid-cols-[repeat(auto-fit,minmax(min(9rem,100%),1fr))] sm:grid-cols-2' : 'grid-cols-[minmax(0,1fr)]')}>
      {terms.map((term, index) => (
        <li key={term}>
          {children(term, index)}
        </li>
      ))}
    </ul>
  )
}

const optionBox = 'flex h-auto min-h-[clamp(3rem,6.7dvh,3.5rem)] w-full items-center justify-start gap-3 rounded-md border px-4 py-2 text-left text-lg font-medium whitespace-normal sm:px-5'

export type OptionResult = { isAnswer: boolean; isChosen: boolean }
type AnswerOptionProps = { index: number; lang?: string; note?: string; noteLang?: string; result: OptionResult | null; onChosen: () => void; children: string }

export function AnswerOption({ index, lang, note, noteLang, result, onChosen, children }: AnswerOptionProps) {
  const unlessDoubleTap = useDoubleTapGuard(null)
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
  return <div className={cn(optionBox, 'bg-background shadow-xs dark:bg-input/30', result.isAnswer && 'border-foreground ring-1 ring-foreground', result.isChosen && !result.isAnswer && 'border-destructive')}>{content}</div>
}

export function NextFooter({ isRight, onNext, children = '下一個' }: { isRight: boolean; onNext: () => void; children?: string }) {
  const unlessDoubleTap = useDoubleTapGuard(null)
  const next = useRef<HTMLButtonElement>(null)
  const isVerdictBelow = useIsVerdictBelow(next)
  return (
    <footer className={cn(roundFooter, isVerdictBelow && 'border-t')}>
      {isVerdictBelow && (
        <Button variant="ghost" className="-mt-2 mb-1 h-11 w-full px-0 text-base" onClick={unlessDoubleTap(scrollToVerdict)}>
          <VerdictMark isRight={isRight} />
          {isRight ? '答對了' : '答錯了'}
          <span className="ml-auto flex items-center gap-1 font-normal text-muted-foreground">
            看說明
            <ChevronDown aria-hidden className="size-5" />
          </span>
        </Button>
      )}
      <Button ref={next} className="h-14 w-full text-lg" onClick={unlessDoubleTap(onNext)}>
        {children}
      </Button>
    </footer>
  )
}

function verdictShown() {
  return document.querySelector('[data-verdict]')
}

function scrollToVerdict() {
  verdictShown()?.scrollIntoView({ block: 'start', behavior: canMove() ? 'smooth' : 'auto' })
}

function useIsVerdictBelow(next: RefObject<HTMLElement | null>) {
  const [isBelow, setIsBelow] = useState(false)

  useLayoutEffect(() => {
    function measure() {
      const [verdict, button] = [verdictShown(), next.current]
      if (verdict && button) setIsBelow(verdict.getBoundingClientRect().bottom > button.getBoundingClientRect().top)
    }
    measure()
    window.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    return () => {
      window.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
    }
  }, [next])

  return isBelow
}
