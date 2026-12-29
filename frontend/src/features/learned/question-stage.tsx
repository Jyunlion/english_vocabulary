import type { MouseEvent, ReactNode, Ref } from 'react'
import { Link } from 'react-router'
import { KeyHint } from '@/components/key-hint'
import { Button } from '@/components/ui/button'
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

type QuestionStageProps = { ref?: Ref<HTMLDivElement>; question: ReactNode; answers: ReactNode; explanation?: ReactNode; isStacked?: boolean }

export function QuestionStage({ ref, question, answers, explanation, isStacked = false }: QuestionStageProps) {
  const isAnswered = explanation !== undefined
  return (
    <div ref={ref} className={cn('relative isolate flex flex-1 flex-col overflow-x-clip', !isStacked && 'sideways:grid sideways:grid-cols-2', !isStacked && isAnswered && 'sideways:grid-rows-[auto_1fr]')}>
      <section className={cn('@container relative min-w-0 bg-field px-5 py-[clamp(0.75rem,2.8dvh,1.5rem)] sm:px-8', !isAnswered && 'flex flex-1 flex-col before:flex-2 after:flex-3')}>
        <span data-cover aria-hidden className="absolute inset-0 -z-10 origin-top-left bg-field" />
        {question}
      </section>
      <div className={cn('px-5 py-[clamp(0.625rem,2.3dvh,1.25rem)] sideways:col-start-2 sideways:row-start-1 sm:px-8', isAnswered ? 'sideways:row-span-2' : 'sideways:self-center')}>{answers}</div>
      {isAnswered && (
        <div data-opens="explanation" className="flex-1 px-5 pb-6 sideways:py-3 sm:px-8">
          {explanation}
        </div>
      )}
    </div>
  )
}

export function QuestionLine({ isAnswered = false, className, children }: { isAnswered?: boolean; className?: string; children: string }) {
  return <span className={isAnswered ? 'sr-only' : cn('mt-4 block text-lg text-muted-foreground short:mt-2', className)}>{children}</span>
}

type OptionListProps = { terms: string[]; areShort?: boolean; children: (term: string, index: number) => ReactNode }

export function OptionList({ terms, areShort = false, children }: OptionListProps) {
  return (
    <ul className={cn('grid gap-[clamp(0.5rem,1.4dvh,0.75rem)] sideways:grid-cols-[minmax(0,1fr)]', areShort ? 'grid-cols-[repeat(auto-fit,minmax(min(9rem,100%),1fr))] sm:grid-cols-2' : 'grid-cols-[minmax(0,1fr)]')}>
      {terms.map((term, index) => (
        <li key={term} className="relative z-1" data-opens={`option-${term}`}>
          {children(term, index)}
        </li>
      ))}
    </ul>
  )
}

export function OptionButton({ index, lang, onChosen, children }: { index: number; lang?: string; onChosen: () => void; children: string }) {
  const unlessDoubleTap = useDoubleTapGuard(null)
  return (
    <Button variant="outline" className="h-auto min-h-[clamp(3rem,6.7dvh,3.5rem)] w-full justify-start px-5 py-2 text-left text-lg whitespace-normal" lang={lang} onClick={unlessDoubleTap(onChosen)}>
      <KeyHint>{index + 1}</KeyHint>
      <span className="min-w-0 wrap-anywhere">{children}</span>
    </Button>
  )
}

export function NextFooter({ onNext, children = '下一個' }: { onNext: () => void; children?: string }) {
  const unlessDoubleTap = useDoubleTapGuard(null)
  return (
    <footer className={roundFooter}>
      <Button className="h-14 w-full text-lg" onClick={unlessDoubleTap(onNext)}>
        {children}
      </Button>
    </footer>
  )
}
