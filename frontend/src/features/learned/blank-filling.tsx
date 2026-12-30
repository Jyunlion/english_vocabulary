import { Fragment, useEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import { ArrowDown, Check, Eraser, X } from 'lucide-react'
import { RevealButton } from '@/components/reveal-button'
import { KeyHint } from '@/components/key-hint'
import { ScoreTitle } from '@/components/score-title'
import { Button } from '@/components/ui/button'
import { withoutOnEnvelope, type Range, type Sheet } from '@/features/book/genre'
import { GenrePassage } from '@/features/book/genre-passage'
import { RoundHeader } from '@/features/study/round-header'
import { hideArticle, splitTrailingMarks } from '@/lib/book'
import { useCloseOnBack } from '@/lib/use-close-on-back'
import { useCloseOnEscape } from '@/lib/use-close-on-escape'
import { useDoubleTap, useDoubleTapGuard } from '@/lib/use-double-tap'
import { useTopOfScreen } from '@/lib/use-top-of-screen'
import { useWayBack } from '@/lib/use-way-back'
import { canMove } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { wholeWord } from '@/lib/word-forms'
import { emptyPlaces } from './blanks'
import { FilledField } from './filled-field'
import { FinishedLink, footerButton as finishedButton, roundFooter } from './question-stage'

const mostKeys = 4
const footerButton = 'h-auto min-h-14 flex-1 basis-32 px-2 py-2 text-lg whitespace-normal'
const linesAfterBlank = 72

type FillingRoundProps = { leaveTo: string; answers: unknown[]; isChecked: boolean; children: ReactNode }

export function FillingRound({ leaveTo, answers, isChecked, children }: FillingRoundProps) {
  const left = isChecked ? 0 : emptyPlaces(answers).length
  return (
    <main className={cn('mx-auto flex min-h-dvh max-w-2xl flex-col', !isChecked && 'beside:max-w-6xl')}>
      <div className={cn(!isChecked && 'sticky top-0 z-3 bg-background')}>
        <RoundHeader leaveTo={leaveTo} label="填空進度" done={answers.length - left} total={answers.length} remaining={left > 0 ? `還剩 ${left} 格` : null} onUndo={null} />
      </div>
      {children}
    </main>
  )
}

export type Piece = { text: string; blank?: number; isMarked?: boolean }

type BlankedTextProps = { pieces: Piece[]; renderBlank: (blank: number) => ReactNode; renderMarked?: (text: string) => ReactNode }

function BlankedText({ pieces, renderBlank, renderMarked = (text) => text }: BlankedTextProps) {
  const isPlain = ({ blank, isMarked }: Piece) => blank === undefined && !isMarked
  return pieces.map((piece, position) => {
    const { text, blank } = piece
    if (isPlain(piece)) return <span key={position}>{position > 0 ? splitTrailingMarks(text).rest : text}</span>
    const next = pieces.at(position + 1)
    return (
      <span key={position} className="whitespace-nowrap">
        {blank === undefined ? renderMarked(text) : renderBlank(blank)}
        {next && isPlain(next) && splitTrailingMarks(next.text).marks}
      </span>
    )
  })
}

function piecesWithin(pieces: Piece[], { start, end }: Range): Piece[] {
  let next = 0
  return pieces.flatMap((piece) => {
    const from = next
    next += piece.text.length
    if (piece.blank !== undefined) return from >= start && from < end ? [piece] : []
    const text = piece.text.slice(Math.max(0, start - from), Math.max(0, end - from))
    return text ? [{ ...piece, text }] : []
  })
}

function textOf(pieces: Piece[]) {
  return pieces.map(({ text }) => text).join('')
}

function lineSpaceOf(pieces: Piece[]) {
  return cn('lg:text-xl', pieces.some(({ blank }) => blank !== undefined) ? 'leading-[3rem]' : 'leading-[1.85]')
}

const edgeOnPaper = 'border-t border-foreground/40 beside:border-t-0'
const besideText = 'beside:top-17 beside:bottom-auto beside:self-start'

type Value = string | number
type Option<T> = { value: T; form: string }

type BlankFillingProps<T extends Value> = {
  title: string
  hint?: string
  sheets: Sheet[]
  paragraphs: Piece[][]
  answers: (T | null)[]
  optionsOf: (blank: number) => Option<T>[]
  isShared?: boolean
  onChanged: (blank: number, value: T | null) => (T | null)[]
  onChecked: () => void
}

function withoutArticleHints(pieces: Piece[]): Piece[] {
  return pieces.map((piece, position) => (pieces[position + 1]?.blank === undefined ? piece : { ...piece, text: hideArticle(piece.text) }))
}

export function BlankFilling<T extends Value>({ title, hint, sheets, paragraphs, answers, optionsOf, isShared = false, onChanged, onChecked }: BlankFillingProps<T>) {
  const [active, setActive] = useState<number | null>(null)
  const [isAsking, setIsAsking] = useState(false)
  const [message, setMessage] = useState('')
  const heading = useTopOfScreen()
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const panel = useRef<HTMLElement>(null)
  const isDoubleTap = useDoubleTap(active)
  const unlessDoubleTap = useDoubleTapGuard(`${active} ${isAsking}`)
  const missing = emptyPlaces(answers)
  const blanked = paragraphs.flat().flatMap(({ text, blank }) => (blank === undefined ? [] : [text]))
  const isOnField = sheets.every(({ genre }) => genre === 'plain')
  const formOf = (blank: number, value: T | null) => (value === null ? null : (optionsOf(blank).find((option) => option.value === value)?.form ?? null))

  useEffect(() => {
    const button = active === null ? null : buttons.current[active]
    if (!button || !panel.current) return
    const isBeside = panel.current.getBoundingClientRect().left > button.getBoundingClientRect().right
    button.style.scrollMarginBottom = `${(isBeside ? 0 : panel.current.offsetHeight) + linesAfterBlank}px`
    button.scrollIntoView({ block: 'nearest' })
  }, [active])

  function open(blank: number) {
    setActive(blank)
    setIsAsking(false)
  }

  function close() {
    if (active !== null) buttons.current[active]?.focus({ preventScroll: true })
    setActive(null)
  }

  function choose(blank: number, value: T | null) {
    const next = onChanged(blank, value)
    const emptied = answers.findIndex((answer, index) => index !== blank && answer !== null && next[index] === null)
    const left = emptyPlaces(next)
    const isFull = left.length === 0
    setMessage(
      [
        value === null ? `第 ${blank + 1} 格清空了。` : `第 ${blank + 1} 格填了 ${formOf(blank, value)}。`,
        emptied >= 0 ? `第 ${emptied + 1} 格空出來了。` : '',
        isFull ? '每一格都填好了，可以對答案。' : '',
      ].join(''),
    )
    if (value !== null && !isFull) return setActive(left.find((empty) => empty > blank) ?? left[0])
    buttons.current[blank]?.focus({ preventScroll: true })
    if (isFull) setActive(null)
  }

  return (
    <div className="flex flex-1 flex-col beside:grid beside:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <section className={cn('min-w-0 flex-1 px-5 pb-6 sm:px-8 lg:pb-10', isOnField ? 'bg-field [--blank:var(--background)]' : '[--blank:var(--field)]')}>
        <div className="-mx-5 flex flex-wrap items-baseline justify-between gap-x-4 bg-field px-5 pt-4 pb-1 sm:-mx-8 sm:px-8">
          <h1 ref={heading} tabIndex={-1} className="text-xl font-bold outline-none">
            {title}
          </h1>
          {hint && <p className="text-muted-foreground">{hint}</p>}
        </div>
        <GenrePassage
          sheets={withoutOnEnvelope(sheets, (value) => wholeWord(blanked).test(value))}
          texts={paragraphs.map(textOf)}
          textClass={(paragraph) => lineSpaceOf(paragraphs[paragraph])}
          renderText={(paragraph, range) => (
            <BlankedText
              pieces={withoutArticleHints(piecesWithin(paragraphs[paragraph], range))}
              renderBlank={(blank) => {
                const form = formOf(blank, answers[blank])
                return (
                  <button
                    ref={(button) => {
                      buttons.current[blank] = button
                    }}
                    type="button"
                    aria-label={form ? `${blank + 1} ${form}，填好的格子` : `${blank + 1}，還沒填的格子`}
                    aria-expanded={active === blank}
                    className={cn(
                      'ml-0.5 inline-flex min-h-11 scroll-mt-24 max-w-full min-w-24 items-center gap-2 rounded-t-sm border-b-2 border-foreground px-2 text-left align-middle leading-tight whitespace-normal outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                      active === blank ? 'rounded-b-sm bg-foreground text-background' : cn('hover:bg-muted', !form && 'bg-(--blank)'),
                    )}
                    onClick={(event) => {
                      if (active !== blank) open(blank)
                      else if (!isDoubleTap(event)) close()
                    }}
                  >
                    <span className="text-base tabular-nums opacity-80">{blank + 1}</span>
                    {form && <span className="min-w-0 font-bold">{form}</span>}
                  </button>
                )
              }}
            />
          )}
        />
      </section>
      <p role="status" className="sr-only">
        {message}
      </p>
      {active !== null ? (
        <OptionPanel
          ref={panel}
          options={optionsOf(active)}
          placeOf={(value) => (isShared ? answers.indexOf(value) : answers[active] === value ? active : -1)}
          answers={answers}
          blank={active}
          isOnField={isOnField}
          onChosen={(value) => choose(active, value)}
          onClose={close}
        />
      ) : (
        <footer className={cn(roundFooter, besideText, !isOnField && edgeOnPaper)}>
          {isAsking && (
            <p role="status" className="mb-3 text-lg font-bold">
              還有 {missing.length} 格沒填：第 {missing.map((blank) => blank + 1).join('、')} 格
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            {missing.length > 0 && (
              <Button className={footerButton} onClick={unlessDoubleTap(() => open(missing[0]))}>
                填第 {missing[0] + 1} 格
              </Button>
            )}
            {missing.length < answers.length && <Button variant={missing.length > 0 ? 'outline' : 'default'} className={footerButton} onClick={unlessDoubleTap(() => (isAsking || missing.length === 0 ? onChecked() : setIsAsking(true)))}>
              {isAsking ? '直接對答案' : '對答案'}
            </Button>}
          </div>
        </footer>
      )}
    </div>
  )
}

type OptionPanelProps<T extends Value> = {
  ref: Ref<HTMLElement>
  options: Option<T>[]
  placeOf: (value: T) => number
  answers: (T | null)[]
  blank: number
  isOnField: boolean
  onChosen: (value: T | null) => void
  onClose: () => void
}

function OptionPanel<T extends Value>({ ref, options, placeOf, answers, blank, isOnField, onChosen, onClose }: OptionPanelProps<T>) {
  const heading = useRef<HTMLHeadingElement>(null)
  const unlessDoubleTap = useDoubleTapGuard(`${blank} ${answers.join()}`)
  useCloseOnBack(onClose)
  useCloseOnEscape(onClose)
  const hasKeys = options.length <= mostKeys

  useEffect(() => {
    if (!hasKeys) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      const option = options[Number(event.key) - 1]
      if (option) onChosen(option.value)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [blank])

  return (
    <section
      ref={ref}
      aria-labelledby="word-bank"
      className={cn('sticky bottom-0 z-2 max-h-[45dvh] overflow-y-auto overscroll-contain bg-background px-5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-8 beside:max-h-[calc(100dvh-4.25rem)]', besideText, !isOnField && edgeOnPaper)}
    >
      <div className="sticky top-0 z-1 flex items-center bg-background py-1">
        <h2 id="word-bank" ref={heading} tabIndex={-1} className="flex-1 text-lg font-bold whitespace-nowrap outline-none">
          第 {blank + 1} 格
        </h2>
        {answers[blank] !== null && (
          <Button variant="ghost" className="h-11 px-2 text-base" onClick={unlessDoubleTap(() => onChosen(null))}>
            <Eraser aria-hidden />
            清空
          </Button>
        )}
        <Button variant="ghost" size="icon" className="-mr-3 size-11" aria-label="關閉" onClick={onClose}>
          <X className="size-5" />
        </Button>
      </div>
      <ul className="flex flex-wrap gap-2 pt-1 beside:gap-3">
        {options.map(({ value, form }, index) => {
          const place = placeOf(value)
          return (
            <li key={value} className={cn('max-w-full', hasKeys && 'flex-[1_1_40%] beside:basis-full')}>
              <Button
                variant="outline"
                className={cn('h-auto min-h-12 max-w-full flex-wrap gap-x-2 gap-y-0 px-3 py-1 text-lg whitespace-normal', hasKeys && 'w-full justify-start px-4 lg:min-h-14', place >= 0 && 'border-dashed bg-muted text-muted-foreground', place === blank && 'border-2 border-solid border-foreground font-bold text-foreground')}
                aria-pressed={place === blank}
                onClick={unlessDoubleTap(() => onChosen(place === blank ? null : value))}
              >
                {hasKeys && <KeyHint>{index + 1}</KeyHint>}
                <span lang="en" className={hasKeys ? 'wrap-break-word' : 'min-w-0 wrap-anywhere'}>
                  {form}
                </span>
                {place >= 0 && <span className="text-sm font-normal">第 {place + 1} 格</span>}
              </Button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

type CheckedParagraph = { pieces: Piece[]; translation: string; notes?: ReactNode }

type BlankResultProps = {
  timeSpent?: ReactNode
  whatNext?: ReactNode
  sheets: Sheet[]
  paragraphs: CheckedParagraph[]
  right: string[]
  chosen: (string | null)[]
  leaveTo: string
  onRepeat: () => void
  renderMarked?: (text: string) => ReactNode
}

export function BlankResult({ timeSpent, whatNext, sheets, paragraphs, right, chosen, leaveTo, onRepeat, renderMarked }: BlankResultProps) {
  const goBack = useWayBack(leaveTo)
  const heading = useTopOfScreen()
  const unlessDoubleTap = useDoubleTapGuard(right.join())
  const total = right.length
  const rightCount = right.filter((form, blank) => form === chosen[blank]).length
  const missed = right.flatMap((form, blank) => (form === chosen[blank] ? [] : [blank]))
  const places = useRef<(HTMLSpanElement | null)[]>([])

  function goTo(blank: number) {
    places.current[blank]?.scrollIntoView({ block: 'center', behavior: canMove() ? 'smooth' : 'auto' })
    places.current[blank]?.focus({ preventScroll: true })
  }

  return (
    <>
      <FilledField>
        <ScoreTitle ref={heading} right={rightCount} total={total} unit="格" />
        {timeSpent}
      </FilledField>
      <div className="px-5 pb-6 sm:px-8">
        {missed.length > 0 && (
          <section className="pt-6">
            <h2 className="mb-2 font-bold">填錯的 {missed.length} 格</h2>
            <ul className="divide-y border-y">
              {missed.map((blank) => (
                <li key={blank}>
                  <MissedBlank number={blank + 1} right={right[blank]} chosen={chosen[blank]} onPressed={() => goTo(blank)} />
                </li>
              ))}
            </ul>
            {whatNext}
          </section>
        )}
        <div className="pt-2">
          <GenrePassage
            sheets={sheets}
            texts={paragraphs.map(({ pieces }) => textOf(pieces))}
            textClass={(paragraph) => lineSpaceOf(paragraphs[paragraph].pieces)}
            renderText={(paragraph, range) => (
              <BlankedText
                pieces={piecesWithin(paragraphs[paragraph].pieces, range)}
                renderMarked={renderMarked}
                renderBlank={(blank) => (
                  <CheckedBlank
                    ref={(place) => {
                      places.current[blank] = place
                    }}
                    number={blank + 1}
                    right={right[blank]}
                    chosen={chosen[blank]}
                    render={renderMarked}
                  />
                )}
              />
            )}
            renderAfter={(places) => (
              <>
                {places.map((place) => (
                  <Fragment key={place}>{paragraphs[place].notes}</Fragment>
                ))}
                <Translations texts={places.flatMap((place) => paragraphs[place].translation || [])} />
              </>
            )}
          />
        </div>
      </div>
      <footer className={cn(roundFooter, 'flex flex-wrap gap-3')}>
        <Button variant="outline" className={finishedButton} onClick={unlessDoubleTap(onRepeat)}>
          再做一次
        </Button>
        <FinishedLink to={leaveTo} variant="default" onClick={goBack}>
          回到短文
        </FinishedLink>
      </footer>
    </>
  )
}

type MissedBlankProps = { number: number; right: string; chosen: string | null; onPressed: () => void }

function MissedBlank({ number, right, chosen, onPressed }: MissedBlankProps) {
  return (
    <button type="button" className="flex min-h-12 w-full items-center gap-3 py-2 text-left text-lg leading-snug outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50" onClick={onPressed}>
      <span className="sr-only">{`第 ${number} 格，`}</span>
      <span aria-hidden className="min-w-5 shrink-0 text-base text-muted-foreground tabular-nums">
        {number}
      </span>
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-5 gap-y-1">
        <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
          <X aria-hidden className="size-5 shrink-0 text-destructive" strokeWidth={3} />
          {chosen !== null && <span className="sr-only">你填：</span>}
          <span lang={chosen === null ? undefined : 'en'} className="min-w-0 wrap-anywhere">
            {chosen ?? '沒填'}
          </span>
        </span>
        <span className="flex min-w-0 items-center gap-1.5">
          <Check aria-hidden className="size-5 shrink-0" strokeWidth={3} />
          <span className="sr-only">正確答案：</span>
          <span lang="en" className="min-w-0 font-bold wrap-anywhere">
            {right}
          </span>
        </span>
      </span>
      <ArrowDown aria-hidden className="size-5 shrink-0" />
    </button>
  )
}

type CheckedBlankProps = { ref: Ref<HTMLSpanElement>; number: number; right: string; chosen: string | null; render?: (text: string) => ReactNode }

function CheckedBlank({ ref, number, right, chosen, render = (text) => <span className="min-w-0 font-bold whitespace-normal">{text}</span> }: CheckedBlankProps) {
  const isRight = chosen === right
  const Mark = isRight ? Check : X
  return (
    <>
      <span ref={ref} tabIndex={-1} className="inline-flex max-w-full items-center gap-1 rounded-xs align-middle leading-tight outline-foreground focus:outline-3 focus:outline-offset-4">
        <span className="text-base text-muted-foreground tabular-nums">{number}</span>
        <Mark aria-label={isRight ? '答對' : '答錯'} className={cn('size-5 shrink-0', !isRight && 'text-destructive')} />
        {render(right)}
      </span>
      {!isRight && <wbr />}
      {!isRight && (
        <span lang="zh-Hant-TW" className="text-base whitespace-normal">
          {chosen === null ? (
            '（沒填）'
          ) : (
            <>
              （你填 <s lang="en">{chosen}</s>）
            </>
          )}
        </span>
      )}
    </>
  )
}

function Translations({ texts }: { texts: string[] }) {
  const [translated, setTranslated] = useState(false)
  if (texts.length === 0) return null
  return (
    <>
      {translated &&
        texts.map((text, index) => (
          <p key={index} className="mt-2 leading-relaxed">
            {text}
          </p>
        ))}
      <RevealButton isOpen={translated} onClick={() => setTranslated(!translated)}>
        {translated ? '收起翻譯' : '看翻譯'}
      </RevealButton>
    </>
  )
}
