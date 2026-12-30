import { useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode, type RefObject } from 'react'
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
      <div className={cn('flex flex-1 flex-col sideways:contents', holdsStill && 'flex-none', holdsStill && !isStacked && 'min-h-[calc(100dvh-4.25rem-max(35dvh,18rem))]')}>
        <section className={cn('@container flex min-w-0 flex-1 flex-col bg-field px-5 py-[clamp(0.75rem,2.8dvh,1.5rem)] before:flex-2 after:flex-3 sm:px-8', holdsStill && 'pb-1 sideways:self-start')}>{question}</section>
        <div className={cn('px-5 py-[clamp(0.625rem,2.3dvh,1.25rem)] sideways:col-start-2 sideways:row-start-1 sm:px-8', holdsStill ? 'sideways:row-span-2' : 'sideways:self-center')}>{answers}</div>
      </div>
      {holdsStill && <div className={cn('flex-1 px-5 pt-4 pb-6 compact:pt-2 sideways:pt-1 sm:px-8', explanation ? 'arrives bg-background sideways:bg-transparent' : 'min-h-22')}>{explanation}</div>}
    </div>
  )
}

export function QuestionLine({ className, children }: { className?: string; children: string }) {
  return <span className={cn('mt-4 block text-lg text-muted-foreground compact:mt-2', className)}>{children}</span>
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
    <ul style={{ '--longest': `${longest}ch` } as CSSProperties} className={cn('grid gap-[clamp(0.5rem,1dvh,0.75rem)] text-lg font-medium sideways:grid-cols-[minmax(0,1fr)]', areShort ? twoColumnsWhenWordsFit : 'grid-cols-[minmax(0,1fr)]')}>
      {terms.map((term, index) => (
        <li key={term}>
          {children(term, index)}
        </li>
      ))}
    </ul>
  )
}

const optionBox = 'flex h-auto min-h-[clamp(2.75rem,5.7dvh,3.5rem)] w-full items-center justify-start gap-3 rounded-md border px-4 py-2 text-left text-lg font-medium whitespace-normal sm:px-5'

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

type NextFooterProps = { isRight: boolean; gist?: string; onNext: () => void; children?: string }

export function NextFooter({ isRight, gist = '看說明', onNext, children = '下一個' }: NextFooterProps) {
  const unlessDoubleTap = useDoubleTapGuard(null)
  const next = useRef<HTMLButtonElement>(null)
  const keyPiece = useKeyPieceView(next)
  return (
    <footer className={cn(roundFooter, keyPiece === 'below' ? 'border-t' : fadesWhatFollows, keyPiece === 'cut' && 'before:h-16')}>
      {keyPiece === 'cut' && (
        <Button variant="outline" className="absolute right-5 bottom-full h-11 rounded-full px-4 text-base sm:right-8 sideways:right-[calc(50%+1.25rem)]" onClick={unlessDoubleTap(readOn)}>
          繼續看
          <ChevronDown aria-hidden className="size-5" />
        </Button>
      )}
      {keyPiece === 'below' && (
        <Button variant="ghost" className="-mt-1 mb-2 h-auto min-h-11 w-full py-1 text-base whitespace-normal has-[>svg]:px-0" onClick={unlessDoubleTap(readOn)}>
          <VerdictMark isRight={isRight} />
          <span className="sr-only">{isRight ? '答對了' : '答錯了'}</span>
          <span className="min-w-0 line-clamp-2 flex-1 text-left leading-snug font-normal">{gist}</span>
          <ChevronDown aria-hidden className="size-5" />
        </Button>
      )}
      <Button ref={next} className="h-14 w-full text-lg" onClick={unlessDoubleTap(onNext)}>
        {children}
      </Button>
    </footer>
  )
}

const fadesWhatFollows = 'before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-4 before:bg-linear-to-t before:from-background before:to-transparent sideways:before:right-1/2 sideways:before:from-field'

const worthReading = 88
const verdictAtTop = 40

function verdictShown() {
  return document.querySelector('[data-verdict]')
}

function readOn() {
  const behavior = canMove() ? 'smooth' : 'auto'
  const verdict = verdictShown()
  if (verdict && verdict.getBoundingClientRect().top > verdictAtTop) verdict.scrollIntoView({ block: 'start', behavior })
  else window.scrollBy({ top: window.innerHeight / 2, behavior })
}

type KeyPieceView = 'whole' | 'cut' | 'below'

function spaceAbove(next: Element) {
  const { parentElement: footer } = next
  return footer ? parseFloat(getComputedStyle(footer).paddingTop) || 0 : 0
}

function viewOf(piece: Element, next: Element): KeyPieceView {
  const { top, bottom } = piece.getBoundingClientRect()
  const end = next.getBoundingClientRect().top - spaceAbove(next)
  if (bottom <= end + 1) return 'whole'
  return end - top < worthReading ? 'below' : 'cut'
}

function useKeyPieceView(next: RefObject<HTMLElement | null>) {
  const [view, setView] = useState<KeyPieceView>('whole')

  useLayoutEffect(() => {
    function measure() {
      const piece = document.querySelector('[data-key-piece]') ?? verdictShown()
      if (piece && next.current) setView(viewOf(piece, next.current))
    }
    measure()
    window.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    return () => {
      window.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
    }
  }, [next])

  return view
}
