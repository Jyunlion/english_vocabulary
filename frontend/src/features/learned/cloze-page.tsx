import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import { Check, X } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { lookupText, useMarkFinished, useReading, useReadingWords, type Paragraph, type StudiedWord } from '@/features/book/api'
import { WordLookup } from '@/features/book/word-lookup'
import { LeaveLink } from '@/features/study/leave-link'
import { RoundHeader } from '@/features/study/round-header'
import { splitByFocus, splitTrailingMarks } from '@/lib/book'
import { saveLater } from '@/lib/outbox'
import { useDoubleTap, useDoubleTapGuard } from '@/lib/use-double-tap'
import { cn } from '@/lib/utils'
import { clozeOf, drawCloze, emptyBlanks, fill, keepCloze, keptCloze, rightAnswers, startAttempt, type Attempt, type Cloze } from './cloze'
import { useExamWords } from './exam-api'
import { answerPath, readingPath } from './kept-practice'

const footerButton = 'h-auto min-h-14 flex-1 basis-32 px-2 py-2 text-lg whitespace-normal'
const resultButton = 'h-auto min-h-14 max-w-full px-8 py-3 text-lg whitespace-normal'
const lookupButton = 'min-w-0 max-w-full cursor-pointer rounded-sm text-left whitespace-normal font-bold underline decoration-2 underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50'

type Material = { readingId: number; isFinished: boolean; paragraphs: Paragraph[]; words: StudiedWord[]; others: StudiedWord[] }
type Round = { cloze: Cloze; attempt: Attempt }

export function ClozePage() {
  const { readingId = '' } = useParams()
  const reading = useReading(readingId)
  const words = useReadingWords(readingId)
  const others = useExamWords()
  const leaveTo = readingPath(readingId)
  const { id, own, finished = false, paragraphs = [] } = reading.data ?? {}
  const isReady = id !== undefined && words.data && !others.isPending
  const material = { readingId: id ?? 0, isFinished: finished, paragraphs, words: own ? [] : (words.data ?? []), others: others.data ?? [] }
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      {isReady ? (
        <Rounds key={JSON.stringify(paragraphs)} material={material} leaveTo={leaveTo} />
      ) : (
        <div className="px-5 py-6">
          <LeaveLink to={leaveTo} />
          <div className="mt-6">
            <QueryState query={reading}>{() => <QueryState query={words}>{() => <QueryState query={others}>{() => null}</QueryState>}</QueryState>}</QueryState>
          </div>
        </div>
      )}
    </main>
  )
}

function resumed({ readingId, paragraphs, words, others }: Material): Round | null {
  const attempt = keptCloze(readingId)
  const cloze = attempt && clozeOf(attempt, paragraphs, words, others)
  return cloze && { cloze, attempt }
}

function started({ readingId, paragraphs, words, others }: Material): Round | null {
  const cloze = drawCloze(paragraphs, words, others)
  if (!cloze) return null
  const attempt = startAttempt(cloze)
  keepCloze(readingId, attempt)
  return { cloze, attempt }
}

function Rounds({ material, leaveTo }: { material: Material; leaveTo: string }) {
  const markFinished = useMarkFinished()
  const [round, setRound] = useState(() => resumed(material) ?? started(material))
  if (!round) {
    return (
      <div className="px-5 py-6">
        <LeaveLink to={leaveTo} />
        <p className="mt-6 text-lg">這篇裡學過的單字還湊不出 5 格。再多學幾個就可以做。</p>
      </div>
    )
  }
  const { cloze, attempt } = round
  const { paragraphs, readingId, isFinished } = material
  const left = attempt.checked ? 0 : emptyBlanks(attempt).length

  function update(next: Attempt) {
    setRound({ cloze, attempt: next })
    keepCloze(readingId, next)
  }

  function check() {
    for (const answerId of attempt.answerIds) saveLater(answerPath(answerId), 'PUT')
    update({ ...attempt, checked: true })
    if (!isFinished) markFinished(readingId)
  }

  return (
    <>
      <RoundHeader
        leaveTo={leaveTo}
        label="填空進度"
        done={cloze.blanks.length - left}
        total={cloze.blanks.length}
        remaining={left > 0 ? `還剩 ${left} 格` : null}
        onUndo={null}
      />
      {attempt.checked ? (
        <Result cloze={cloze} attempt={attempt} paragraphs={paragraphs} leaveTo={leaveTo} onRepeat={() => setRound(started(material))} />
      ) : (
        <Answering cloze={cloze} attempt={attempt} paragraphs={paragraphs} onChanged={update} onChecked={check} />
      )}
    </>
  )
}

function useTopOfScreen() {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [])
  return heading
}

type ClozeTextProps = { cloze: Cloze; paragraph: Paragraph; index: number; renderBlank: (blank: number) => ReactNode; renderMarked: (text: string) => ReactNode }

function ClozeText({ cloze, paragraph, index, renderBlank, renderMarked }: ClozeTextProps) {
  return (
    <p lang="en" className="text-lg leading-[2.75rem] wrap-anywhere">
      {splitByFocus(paragraph).map(({ text, isFocus }, position, pieces) => {
        if (!isFocus) return <span key={position}>{position > 0 ? splitTrailingMarks(text).rest : text}</span>
        const blank = cloze.blanks.findIndex(({ form, paragraph: place }) => place === index && form === text)
        return (
          <span key={position} className="whitespace-nowrap">
            {blank >= 0 ? renderBlank(blank) : renderMarked(text)}
            {splitTrailingMarks(pieces[position + 1]?.text ?? '').marks}
          </span>
        )
      })}
    </p>
  )
}

type AnsweringProps = { cloze: Cloze; attempt: Attempt; paragraphs: Paragraph[]; onChanged: (attempt: Attempt) => void; onChecked: () => void }

function Answering({ cloze, attempt, paragraphs, onChanged, onChecked }: AnsweringProps) {
  const [active, setActive] = useState<number | null>(null)
  const [isAsking, setIsAsking] = useState(false)
  const [message, setMessage] = useState('')
  const heading = useTopOfScreen()
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const panel = useRef<HTMLElement>(null)
  const isDoubleTap = useDoubleTap(active)
  const unlessDoubleTap = useDoubleTapGuard(`${active} ${isAsking}`)
  const missing = emptyBlanks(attempt)
  const forms = new Map(cloze.bank.map(({ id, form }) => [id, form]))

  useEffect(() => {
    const button = active === null ? null : buttons.current[active]
    if (!button || !panel.current) return
    button.style.scrollMarginBlock = `1rem calc(${panel.current.offsetHeight}px + 1rem)`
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

  function choose(blank: number, wordId: number | null) {
    const next = fill(attempt, blank, wordId)
    const emptied = wordId === null ? -1 : attempt.answers.indexOf(wordId)
    const isFull = emptyBlanks(next).length === 0
    onChanged(next)
    setMessage(
      [
        wordId === null ? `第 ${blank + 1} 格清空了。` : `第 ${blank + 1} 格填了 ${forms.get(wordId)}。`,
        emptied >= 0 ? `第 ${emptied + 1} 格空出來了。` : '',
        isFull ? '每一格都填好了，可以對答案。' : '',
      ].join(''),
    )
    if (wordId !== null && !isFull) return setActive(emptyBlanks(next).find((empty) => empty > blank) ?? emptyBlanks(next)[0])
    buttons.current[blank]?.focus({ preventScroll: true })
    if (isFull) setActive(null)
  }

  return (
    <>
      <div className={cn('flex-1 px-5 pt-3 pb-6 sm:px-8', active !== null && 'pb-[60dvh]')}>
        <h1 ref={heading} tabIndex={-1} className="text-3xl font-bold outline-none">
          文意選填
        </h1>
        <p className="mt-3 text-lg">點空格，再選一個單字填進去。{cloze.bank.length > cloze.blanks.length && `有 ${cloze.bank.length - cloze.blanks.length} 個單字用不到。`}</p>
        {paragraphs.map((paragraph, index) => (
          <div key={index} className="pt-6">
            <ClozeText
              cloze={cloze}
              paragraph={paragraph}
              index={index}
              renderMarked={(text) => text}
              renderBlank={(blank) => {
                const answer = attempt.answers[blank]
                const form = answer === null ? null : (forms.get(answer) ?? null)
                return (
                  <button
                    ref={(button) => {
                      buttons.current[blank] = button
                    }}
                    type="button"
                    aria-label={`第 ${blank + 1} 格，${form ? `填了 ${form}` : '還沒填'}`}
                    aria-expanded={active === blank}
                    className={cn(
                      'ml-0.5 inline-flex min-h-10 max-w-full min-w-24 items-center gap-2 rounded-t-sm border-b-2 border-foreground px-2 text-left align-middle leading-tight whitespace-normal outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50',
                      active === blank && 'bg-field outline-2 outline-foreground',
                    )}
                    onClick={(event) => {
                      if (active !== blank) open(blank)
                      else if (!isDoubleTap(event)) close()
                    }}
                  >
                    <span className="text-base text-muted-foreground tabular-nums">{blank + 1}</span>
                    {form && <span className="min-w-0 font-bold">{form}</span>}
                  </button>
                )
              }}
            />
          </div>
        ))}
      </div>
      <p role="status" className="sr-only">
        {message}
      </p>
      {active !== null ? (
        <WordBank ref={panel} cloze={cloze} attempt={attempt} blank={active} onChosen={(wordId) => choose(active, wordId)} onClose={close} />
      ) : (
        <footer className="sticky bottom-0 bg-background px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-8">
          {isAsking && (
            <p role="status" className="mb-3 text-lg font-bold">
              還有 {missing.length} 格沒填：第 {missing.map((blank) => blank + 1).join('、')} 格
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            {isAsking && (
              <Button className={footerButton} onClick={unlessDoubleTap(() => open(missing[0]))}>
                填第 {missing[0] + 1} 格
              </Button>
            )}
            <Button variant={isAsking ? 'outline' : 'default'} className={footerButton} onClick={unlessDoubleTap(() => (isAsking || missing.length === 0 ? onChecked() : setIsAsking(true)))}>
              {isAsking ? '直接對答案' : '對答案'}
            </Button>
          </div>
        </footer>
      )}
    </>
  )
}

type WordBankProps = { ref: Ref<HTMLElement>; cloze: Cloze; attempt: Attempt; blank: number; onChosen: (wordId: number | null) => void; onClose: () => void }

function WordBank({ ref, cloze, attempt: { answers }, blank, onChosen, onClose }: WordBankProps) {
  const heading = useRef<HTMLHeadingElement>(null)
  const unlessDoubleTap = useDoubleTapGuard(`${blank} ${answers.join()}`)

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [blank])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  })

  return (
    <section
      ref={ref}
      aria-labelledby="word-bank"
      className="fixed inset-x-0 bottom-0 z-10 max-h-[55dvh] overflow-y-auto border-t-4 border-foreground bg-background pb-[max(1rem,env(safe-area-inset-bottom))]"
    >
      <div className="mx-auto max-w-2xl px-5">
        <div className="sticky top-0 flex items-center bg-background py-1">
          <h2 id="word-bank" ref={heading} tabIndex={-1} className="flex-1 text-lg font-bold whitespace-nowrap outline-none">
            第 {blank + 1} 格
          </h2>
          {answers[blank] !== null && (
            <Button variant="ghost" className="h-11 px-2 text-base" onClick={unlessDoubleTap(() => onChosen(null))}>
              清空
            </Button>
          )}
          <Button variant="ghost" size="icon" className="-mr-3 size-11" aria-label="關閉" onClick={onClose}>
            <X className="size-5" />
          </Button>
        </div>
        <ul className="flex flex-wrap gap-2 pt-1">
          {cloze.bank.map(({ id, form }) => {
            const place = answers.indexOf(id)
            return (
              <li key={id} className="max-w-full">
                <Button
                  variant="outline"
                  className={cn('h-auto min-h-12 max-w-full flex-wrap gap-x-2 gap-y-0 px-3 py-1 text-lg whitespace-normal', place >= 0 && 'border-dashed bg-muted text-muted-foreground', place === blank && 'border-2 border-solid border-foreground font-bold text-foreground')}
                  aria-pressed={place === blank}
                  onClick={unlessDoubleTap(() => onChosen(place === blank ? null : id))}
                >
                  <span lang="en" className="min-w-0 wrap-anywhere">
                    {form}
                  </span>
                  {place >= 0 && <span className="text-sm font-normal">第 {place + 1} 格</span>}
                </Button>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

type ResultProps = { cloze: Cloze; attempt: Attempt; paragraphs: Paragraph[]; leaveTo: string; onRepeat: () => void }

function Result({ cloze, attempt, paragraphs, leaveTo, onRepeat }: ResultProps) {
  const [lookup, setLookup] = useState<string | null>(null)
  const heading = useTopOfScreen()
  const unlessDoubleTap = useDoubleTapGuard(cloze)
  const total = cloze.blanks.length
  const right = rightAnswers(attempt)
  const forms = new Map(cloze.bank.map(({ id, form }) => [id, form]))

  function lookupOf(text: string) {
    return (
      <button type="button" className={lookupButton} onClick={() => setLookup(lookupText(text))}>
        {text}
      </button>
    )
  }

  return (
    <div className={cn('pb-10', lookup && 'pb-[55dvh]')}>
      <section className="mt-3 bg-field px-5 py-8 sm:px-8">
        <h1 ref={heading} tabIndex={-1} className="text-3xl font-bold outline-none">
          {right === total ? `${total} 格都答對了` : `${total} 格答對 ${right} 格`}
        </h1>
        <p className="mt-3 text-lg">點有底線的單字，可以看完整的說明。</p>
      </section>
      <div className="px-5 sm:px-8">
        {paragraphs.map((paragraph, index) => (
          <ResultParagraph key={index} translation={paragraph.translation}>
            <ClozeText
              cloze={cloze}
              paragraph={paragraph}
              index={index}
              renderMarked={lookupOf}
              renderBlank={(blank) => {
                const { form } = cloze.blanks[blank]
                const answer = attempt.answers[blank]
                const isRight = answer === attempt.blanks[blank]
                const Mark = isRight ? Check : X
                return (
                  <>
                    <span className="inline-flex max-w-full items-center gap-1 align-middle leading-tight">
                      <span className="text-base text-muted-foreground tabular-nums">{blank + 1}</span>
                      <Mark aria-label={isRight ? '答對' : '答錯'} className={cn('size-5 shrink-0', !isRight && 'text-destructive')} />
                      {lookupOf(form)}
                    </span>
                    {!isRight && <wbr />}
                    {!isRight && (
                      <span lang="zh-Hant-TW" className="text-base whitespace-normal">
                        {answer === null ? (
                          '（沒填）'
                        ) : (
                          <>
                            （你填 <s lang="en">{forms.get(answer)}</s>）
                          </>
                        )}
                      </span>
                    )}
                  </>
                )
              }}
            />
          </ResultParagraph>
        ))}
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild className={resultButton}>
            <Link to={leaveTo}>回到短文</Link>
          </Button>
          <Button variant="outline" className={resultButton} onClick={unlessDoubleTap(onRepeat)}>
            再做一次
          </Button>
        </div>
      </div>
      {lookup && <WordLookup key={lookup} text={lookup} onClose={() => setLookup(null)} />}
    </div>
  )
}

function ResultParagraph({ translation, children }: { translation: string; children: ReactNode }) {
  const [translated, setTranslated] = useState(false)
  return (
    <section className="pt-6">
      {children}
      {translated && <p className="mt-2 leading-relaxed">{translation}</p>}
      {translation && (
        <Button variant="ghost" className="-ml-4 h-11 text-base text-muted-foreground" aria-expanded={translated} onClick={() => setTranslated(!translated)}>
          {translated ? '收起翻譯' : '看翻譯'}
        </Button>
      )}
    </section>
  )
}
