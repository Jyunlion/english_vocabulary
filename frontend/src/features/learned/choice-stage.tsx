import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { canMove } from '@/lib/motion'
import { useDoubleTapGuard } from '@/lib/use-double-tap'
import { cn } from '@/lib/utils'
import { roundFooter } from './question-stage'
import { VerdictMark } from './verdict'

type ReasonPlace = 'above' | 'beside' | 'below'
type Part = RefObject<HTMLElement | null>

type ChoiceStageProps = {
  question: ReactNode
  answers: ReactNode
  explanation: ReactNode
  isRight: boolean | null
  gist?: string
  next?: string
  isStacked?: boolean
  onNext: () => void
}

export function ChoiceStage({ question, answers, explanation, isRight, gist = '看說明', next = '下一個', isStacked = false, onNext }: ChoiceStageProps) {
  const stage = useRef<HTMLDivElement>(null)
  const asked = useRef<HTMLElement>(null)
  const options = useRef<HTMLDivElement>(null)
  const footer = useRef<HTMLElement>(null)
  const isAnswered = isRight !== null
  const place = useReasonPlace({ stage, asked, options, footer }, isAnswered)
  const isTight = useRoomForReason(options, isAnswered && place === 'above')
  const readingEnd = place === 'above' ? options : footer
  const view = useKeyPieceView(readingEnd, isAnswered, isTight)
  const cue = isAnswered && view.shows !== 'whole' && <ReadingCue view={view} readingEnd={readingEnd} isRight={isRight} gist={gist} />
  const isBelow = place === 'below'

  return (
    <>
      <div
        ref={stage}
        data-reason={place}
        data-tight={isTight}
        className={cn('group/stage flex flex-1 flex-col overflow-x-clip bg-field', !isStacked && 'sideways:grid sideways:grid-cols-2 sideways:grid-rows-[auto_1fr]')}
      >
        <section ref={asked} className={cn('@container flex min-w-0 flex-col px-5 pt-[clamp(0.75rem,2.8dvh,1.5rem)] pb-3 compact:pb-1 sm:px-8 sm:pt-[max(1.5rem,(100dvh-46rem)/3)] sideways:pt-1', !isStacked && 'sideways:self-start')}>
          {question}
        </section>
        <div
          ref={options}
          className={cn(
            'bg-field px-5 pt-3 compact:pt-2 sm:px-8',
            !isStacked && 'sideways:col-start-2 sideways:row-span-2 sideways:row-start-1 sideways:self-end',
            isBelow ? 'pb-3' : 'sticky bottom-(--next-footer) z-1',
            place === 'above' && 'order-last',
            place === 'above' && isAnswered && fades,
          )}
        >
          {place === 'above' && cue}
          {answers}
        </div>
        <div className={cn('flex-1 px-5 sm:px-8 sideways:pt-1', !isStacked && 'sideways:col-start-1 sideways:row-start-2', isAnswered && 'arrives bg-background pt-3 pb-5 compact:pt-2', isAnswered && !isStacked && 'sideways:bg-transparent')}>{explanation}</div>
        {place !== 'above' && cue && <div className={cn('sticky bottom-(--next-footer) z-3 h-0', !isStacked && 'sideways:col-start-1 sideways:row-start-2 sideways:self-end')}>{cue}</div>}
      </div>
      <footer ref={footer} className={cn(roundFooter, 'h-(--next-footer)', isBelow && isAnswered ? 'bg-background' : 'bg-field', !isAnswered && 'static', place !== 'above' && isAnswered && (isStacked ? fades : fadesBeside))}>
        {isAnswered && <NextButton onNext={onNext}>{next}</NextButton>}
      </footer>
    </>
  )
}

const fades = 'before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-6 before:bg-linear-to-t before:from-background before:to-transparent'

const fadesBeside = `${fades} sideways:before:right-1/2 sideways:before:from-field`

function NextButton({ onNext, children }: { onNext: () => void; children: string }) {
  const unlessDoubleTap = useDoubleTapGuard(null)
  return (
    <Button className="h-14 w-full text-lg compact:h-12" onClick={unlessDoubleTap(onNext)}>
      {children}
    </Button>
  )
}

type KeyPieceView = { shows: 'whole' | 'cut' } | { shows: 'hidden'; height: number }
type ReadingCueProps = { view: KeyPieceView; readingEnd: Part; isRight: boolean; gist: string }

function ReadingCue({ view, readingEnd, isRight, gist }: ReadingCueProps) {
  const unlessDoubleTap = useDoubleTapGuard(null)
  const readOn = unlessDoubleTap(() => showMore(readingEnd.current))
  if (view.shows !== 'hidden') {
    return (
      <Button variant="outline" className="absolute right-5 bottom-full z-1 h-11 rounded-full px-4 text-base sm:right-8" onClick={readOn}>
        繼續看
        <ChevronDown aria-hidden className="size-5" />
      </Button>
    )
  }
  return (
    <Button
      variant="ghost"
      style={{ minHeight: `max(3.5rem, ${view.height}px)` }}
      className="absolute inset-x-0 bottom-full z-1 h-auto justify-start gap-2.5 rounded-none border-0 border-t bg-background px-5 py-1.5 text-left text-base whitespace-normal has-[>svg]:px-5 sm:px-8 sm:has-[>svg]:px-8"
      onClick={readOn}
    >
      <VerdictMark isRight={isRight} />
      <span className="shrink-0 text-lg font-bold">{isRight ? '答對了' : '答錯了'}</span>
      <span className="line-clamp-2 min-w-0 flex-1 leading-snug font-normal">{gist}</span>
      <ChevronDown aria-hidden className="size-5" />
    </Button>
  )
}

const enoughToReadOn = 48
const verdictAtTop = 40
const slideMs = 220

function verdictShown() {
  return document.querySelector('[data-verdict]')
}

function keyPieceShown() {
  return document.querySelector('[data-key-piece]') ?? verdictShown()
}

function topOf(element: Element | null) {
  return element?.getBoundingClientRect().top ?? 0
}

function showMore(readingEnd: Element | null) {
  const behavior = canMove() ? 'smooth' : 'auto'
  const verdict = verdictShown()
  if (verdict && topOf(verdict) > verdictAtTop) verdict.scrollIntoView({ block: 'start', behavior })
  else window.scrollBy({ top: Math.max(topOf(readingEnd) - 2 * verdictAtTop, verdictAtTop), behavior })
}

function useReasonPlace({ stage, asked, options, footer }: Record<'stage' | 'asked' | 'options' | 'footer', Part>, isAnswered: boolean) {
  const [place, setPlace] = useState<ReasonPlace>('above')

  useLayoutEffect(() => {
    if (isAnswered) return
    function measure() {
      const [question, offered] = [asked.current?.getBoundingClientRect(), options.current?.getBoundingClientRect()]
      if (!question || !offered) return
      if (offered.left > question.left) return setPlace('beside')
      const heights = [question, offered, footer.current?.getBoundingClientRect()].reduce((sum, box) => sum + (box?.height ?? 0), 0)
      setPlace(topOf(stage.current) + window.scrollY + heights <= window.innerHeight + 1 ? 'above' : 'below')
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  })

  return place
}

function useRoomForReason(options: Part, mayMove: boolean) {
  const [isTight, setIsTight] = useState(false)
  const before = useRef<number[]>([])

  useLayoutEffect(() => {
    if (!mayMove) return
    function makeRoom() {
      const keyPiece = keyPieceShown()
      if (!keyPiece || !options.current || keyPiece.getBoundingClientRect().bottom <= topOf(options.current) + 1) return
      before.current = rowsIn(options.current).map(topOf)
      setIsTight(true)
    }
    makeRoom()
    return () => setIsTight(false)
  }, [mayMove, options])

  useLayoutEffect(() => {
    if (!isTight || !options.current || !canMove()) return
    rowsIn(options.current).forEach((row, index) => {
      row.animate({ transform: [`translateY(${before.current[index] - topOf(row)}px)`, 'none'] }, { duration: slideMs, easing: 'ease-out' })
    })
  }, [isTight, options])

  return isTight
}

function rowsIn(options: HTMLElement) {
  return [...options.querySelectorAll('li')]
}

function viewUpTo(end: number): KeyPieceView {
  const keyPiece = keyPieceShown()?.getBoundingClientRect()
  if (!keyPiece || keyPiece.bottom <= end + 1) return { shows: 'whole' }
  if (end - keyPiece.top >= enoughToReadOn) return { shows: 'cut' }
  return { shows: 'hidden', height: Math.max(0, end - topOf(verdictShown())) }
}

function useKeyPieceView(readingEnd: Part, isAnswered: boolean, isTight: boolean) {
  const [view, setView] = useState<KeyPieceView>({ shows: 'whole' })

  useLayoutEffect(() => {
    if (!isAnswered) return
    function measure() {
      if (readingEnd.current) setView(viewUpTo(topOf(readingEnd.current)))
    }
    measure()
    window.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    return () => {
      window.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
    }
  }, [readingEnd, isAnswered, isTight])

  return view
}
