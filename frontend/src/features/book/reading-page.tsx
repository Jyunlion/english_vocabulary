import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, Square, Volume2 } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { GlossedText } from '@/components/word/glossed-text'
import { WordGloss } from '@/components/word/word-gloss'
import { drawCloze, keptCloze } from '@/features/learned/cloze'
import { practiceLeft, readingPath } from '@/features/learned/kept-practice'
import { emptyPlaces } from '@/features/learned/blanks'
import { keptGaps } from '@/features/learned/gaps'
import { keptAttempt } from '@/features/learned/kept-questions'
import { splitByFocus, splitTrailingMarks } from '@/lib/book'
import { baseForms, meaningOf, useGlosses, type Glosses } from '@/lib/glosses'
import { useOutbox } from '@/lib/outbox'
import { canReadAloud, useReadAloud } from '@/lib/use-read-aloud'
import { translateURL } from '@/lib/translate'
import { useSummary } from '@/lib/summary'
import { cn } from '@/lib/utils'
import { sentenceWith } from './saved-words'
import { DeleteArticle } from './delete-article'
import { fromLearned, fromQuestions, fromStudy, fromToday, lookupText, useMarkFinished, useReading, useReadings, useReadingWords, type Paragraph, type Reading, type StudiedWord } from './api'
import { savedPlace, savePlace } from './reading-place'
import { nextStory, passedStories, suggestedStories } from './stories'
import { WordLookup } from './word-lookup'

const origins: Record<string, { to: string; label: string } | undefined> = {
  [fromToday.from]: { to: '/', label: '今天' },
  [fromLearned.from]: { to: '/learned', label: '學過的單字' },
  [fromStudy.from]: { to: '/study', label: '回去學習' },
}
const topMargin = 80
const scrollSettledMs = 200
const maxTranslatedLength = 4000

export function ReadingPage() {
  const { readingId = '' } = useParams()
  const { state } = useLocation() as { state: { from: string } | null }
  const back = (state && origins[state.from]) ?? { to: '/book', label: '全書' }
  const reading = useReading(readingId)
  return (
    <>
      <Link to={back.to} className="mb-4 -ml-1 inline-flex h-11 items-center gap-1 hover:underline">
        <ChevronLeft className="size-5" />
        {back.label}
      </Link>
      <QueryState query={reading}>{(data) => <Article key={data.id} reading={data} />}</QueryState>
    </>
  )
}

function Article({ reading }: { reading: Reading }) {
  const { id, title, translation, page, extra, own, paragraphs } = reading
  const glosses = useGlosses()
  const { learnedCount, notLearned } = useOwnArticleWords(reading)
  const hasBookWords = paragraphs.some(({ focus }) => focus && focus.length > 0)
  const hasGlosses = Object.keys(glosses).length > 0
  const origin = own ? '' : extra ? `用到書本第 ${page} 頁以前的單字。` : `書本第 ${page} 頁。`
  const [lookup, setLookup] = useState<string | null>(null)
  const [plain, setPlain] = useState<{ word: string; sentence: string } | null>(null)
  const [place] = useState(() => savedPlace(id))
  const body = useRef<HTMLDivElement>(null)
  const { read, stop, reading: readingAloud, failed } = useReadAloud()
  const texts = paragraphs.map(({ text }) => text)

  useEffect(() => {
    function rememberPlace() {
      const current = [...(body.current?.children ?? [])].findIndex((paragraph) => paragraph.getBoundingClientRect().bottom > topMargin)
      if (current >= 0) savePlace(id, current)
    }
    let settling: number | undefined
    function onScroll() {
      window.clearTimeout(settling)
      settling = window.setTimeout(rememberPlace, scrollSettledMs)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.clearTimeout(settling)
      window.removeEventListener('scroll', onScroll)
    }
  }, [id])

  return (
    <article className={cn((lookup || plain) && 'pb-[55dvh]')}>
      <h1 lang="en" className="text-3xl font-bold text-balance wrap-anywhere">
        {title}
      </h1>
      {translation && <p className="mt-2 text-lg">{translation}</p>}
      <p className="mt-2 text-muted-foreground">{hasBookWords ? `${origin}點有底線的單字，可以看完整的說明。` : '這篇沒有用到書裡的單字，所以沒有底線。'}{hasGlosses && (own ? '其他的字也可以點，常用的字會有簡單的意思。' : '其他的字也可以點，看簡單的意思。')}</p>
      {learnedCount > 0 && <p className="mt-2 text-lg">這篇有 {learnedCount} 個你學過的單字{notLearned.size > 0 && '，虛線的還沒學到'}。</p>}
      {canReadAloud && (
        <Button
          variant="outline"
          className="mt-5 mr-3 h-12 align-top text-base"
          onClick={() => (readingAloud === null ? read(texts, 0, texts.length - 1) : stop())}
        >
          {readingAloud === null ? <Volume2 className="size-5" /> : <Square className="size-5" />}
          {readingAloud === null ? '聽整篇' : '停止'}
        </Button>
      )}
      {canReadAloud && reading.questions && reading.questions.length > 0 && (
        <Button asChild variant="outline" className="mt-5 mr-3 h-12 align-top text-base">
          <Link to={`${readingPath(id)}/listening`}>先不看，用聽的</Link>
        </Button>
      )}
      {!reading.finished && <GapsLink reading={reading} className="mt-5 mr-3 align-top" />}
      {failed && (
        <p role="alert" className="mt-3 text-destructive">
          這台裝置現在念不出英文。可以到系統設定確認有沒有英文語音。
        </p>
      )}
      {place > 0 && place < paragraphs.length && (
        <Button
          variant="outline"
          className="mt-5 h-12 align-top text-base"
          onClick={() => body.current?.children[place].scrollIntoView({ block: 'start' })}
        >
          從上次讀到的地方繼續
        </Button>
      )}
      <div ref={body}>
        {paragraphs.map((paragraph, index) => (
          <ReadingParagraph
            key={index}
            paragraph={paragraph}
            own={own}
            notLearned={notLearned}
            glosses={glosses}
            isReadAloud={readingAloud === index}
            onReadAloud={() => (readingAloud === index ? stop() : read(texts, index))}
            onLookup={(text) => {
              stop()
              setPlain(null)
              setLookup(text)
            }}
            onPlainLookup={(word) => {
              stop()
              setLookup(null)
              setPlain({ word, sentence: sentenceWith(paragraph.text, word) })
            }}
          />
        ))}
      </div>
      <FinishReading
        reading={reading}
        onFinished={() => {
          setLookup(null)
          setPlain(null)
        }}
      />
      {own && <DeleteArticle id={id} />}
      {!lookup && !plain && <BackToQuestions reading={reading} />}
      {lookup && <WordLookup key={lookup} text={lookup} onClose={() => setLookup(null)} />}
      {plain && <WordGloss word={plain.word} meaning={meaningOf(glosses, plain.word)} sentence={plain.sentence} onClose={() => setPlain(null)} />}
    </article>
  )
}

function headwordsOf(words: StudiedWord[]) {
  return new Set(words.map(({ headword }) => headword.toLowerCase()))
}

function useOwnArticleWords({ id, own }: Reading) {
  const { data = [] } = useReadingWords(String(id), own)
  const words = own ? data : []
  const learned = headwordsOf(words.filter(({ status }) => status !== 'new'))
  const notLearned = words.filter(({ headword }) => !learned.has(headword.toLowerCase()))
  return { learnedCount: learned.size, notLearned: headwordsOf(notLearned) }
}

function FinishReading({ reading, onFinished }: { reading: Reading; onFinished: () => void }) {
  const { stuck } = useOutbox()
  const markFinished = useMarkFinished()

  function finish() {
    onFinished()
    markFinished(reading.id)
  }

  if (reading.finished) {
    const practice = readingPath(reading.id)
    const left = practiceLeft(practice)
    return (
      <div className="mt-10 border-t pt-6">
        <p role="status" className="text-xl font-bold">
          讀過了
        </p>
        {stuck && <p className="mt-2">現在連不上，紀錄先存在這台裝置，連上後會自動儲存。</p>}
        <div className="mt-4 flex flex-wrap gap-3">
          <Button asChild className="h-12 text-base">
            <Link to={`${practice}/practice`}>{left > 0 ? `接著練習，還剩 ${left} 個` : '練習這篇的單字'}</Link>
          </Button>
          <QuestionsLink reading={reading} />
          <GapsLink reading={reading} />
          <ClozeLink reading={reading} />
          <Button asChild variant="outline" className="h-12 text-base">
            <Link to="/">回今天</Link>
          </Button>
        </div>
        <NextStory />
      </div>
    )
  }
  return (
    <div className="mt-10 flex flex-wrap items-center gap-3 border-t pt-6">
      <Button className="h-14 w-full text-lg sm:w-56" onClick={finish}>
        讀完了
      </Button>
      <QuestionsLink reading={reading} />
      <ClozeLink reading={reading} />
    </div>
  )
}

function BackToQuestions({ reading }: { reading: Reading }) {
  const { state } = useLocation() as { state: { from?: string } | null }
  if (state?.from !== fromQuestions.from) return null
  return (
    <div className="sticky bottom-0 bg-background pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <Button asChild className="h-14 w-full text-lg">
        <Link to={`${readingPath(reading.id)}/questions`}>回到題目</Link>
      </Button>
    </div>
  )
}

function QuestionsLink({ reading: { id, questions = [] } }: { reading: Reading }) {
  if (questions.length === 0) return null
  const answered = keptAttempt(id, questions.length)?.answers.length ?? 0
  const left = questions.length - answered
  const label = answered === 0 ? `做 ${left} 題閱讀測驗` : left > 0 ? `接著做閱讀測驗，還剩 ${left} 題` : '看閱讀測驗的結果'
  return (
    <Button asChild variant="outline" className="h-auto min-h-12 max-w-full py-2 text-base whitespace-normal">
      <Link to={`${readingPath(id)}/questions`}>{label}</Link>
    </Button>
  )
}

function GapsLink({ reading: { id, finished, gaps = [] }, className }: { reading: Reading; className?: string }) {
  if (gaps.length === 0) return null
  const attempt = keptGaps(id, gaps)
  const left = attempt ? emptyPlaces(attempt.answers).length : gaps.length
  const started = left > 0 ? `接著做段落填空，還剩 ${left} 格` : '接著做段落填空'
  const label = attempt?.checked ? '看段落填空的結果' : left < gaps.length ? started : finished ? '做段落填空' : '先不看，做段落填空'
  return (
    <Button asChild variant="outline" className={cn('h-auto min-h-12 max-w-full py-2 text-base whitespace-normal', className)}>
      <Link to={`${readingPath(id)}/gaps`}>{label}</Link>
    </Button>
  )
}

function ClozeLink({ reading: { id, own, paragraphs } }: { reading: Reading }) {
  const { data: words } = useReadingWords(String(id), !own)
  const isPossible = useMemo(() => !own && words !== undefined && drawCloze(paragraphs, words) !== null, [own, paragraphs, words])
  if (!isPossible) return null
  const attempt = keptCloze(id)
  const left = attempt ? emptyPlaces(attempt.answers).length : 0
  const hasStarted = attempt !== null && left < attempt.blanks.length
  const label = attempt?.checked ? '看文意選填的結果' : hasStarted ? (left > 0 ? `接著做文意選填，還剩 ${left} 格` : '接著做文意選填') : '做文意選填'
  return (
    <Button asChild variant="outline" className="h-auto min-h-12 max-w-full py-2 text-base whitespace-normal">
      <Link to={`${readingPath(id)}/cloze`}>{label}</Link>
    </Button>
  )
}

function NextStory() {
  const { data: readings = [] } = useReadings()
  const { data: summary } = useSummary()
  const next = summary && nextStory(suggestedStories(readings, summary.learnedThroughPage), passedStories())
  if (!next) return null
  return (
    <p className="mt-6">
      再讀一篇：
      <Link to={`/readings/${next.id}`} lang="en" className="inline-flex min-h-11 items-center font-bold underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        {next.title}
      </Link>
      <span className="ml-2">{next.translation}</span>
    </p>
  )
}

function isOneOf(headwords: Set<string>, text: string) {
  return [text, ...baseForms(text)].some((form) => headwords.has(form))
}

type ReadingParagraphProps = {
  paragraph: Paragraph
  own: boolean
  notLearned: Set<string>
  isReadAloud: boolean
  onReadAloud: () => void
  glosses: Glosses
  onLookup: (text: string) => void
  onPlainLookup: (word: string) => void
}

function ReadingParagraph({ paragraph, own, notLearned, glosses, isReadAloud, onReadAloud, onLookup, onPlainLookup }: ReadingParagraphProps) {
  const [translated, setTranslated] = useState(false)
  return (
    <section className="scroll-mt-4 pt-8">
      <p lang="en" className="text-lg leading-loose wrap-anywhere">
        {splitByFocus(paragraph).map(({ text, isFocus }, index, pieces) =>
          isFocus ? (
            <span key={index} className="whitespace-nowrap">
              <button
                type="button"
                className={cn(
                  'cursor-pointer rounded-sm font-bold underline decoration-2 underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                  isOneOf(notLearned, lookupText(text)) && 'decoration-dashed',
                )}
                onClick={() => onLookup(lookupText(text))}
              >
                {text}
              </button>
              {splitTrailingMarks(pieces[index + 1]?.text ?? '').marks}
            </span>
          ) : (
            <GlossedText key={index} text={index > 0 ? splitTrailingMarks(text).rest : text} glosses={glosses} onLookup={onPlainLookup} />
          ),
        )}
      </p>
      {translated && <p className="mt-2 leading-relaxed">{paragraph.translation}</p>}
      {paragraph.translation && (
        <Button
          variant="ghost"
          className="-ml-4 h-11 text-base text-muted-foreground"
          aria-expanded={translated}
          onClick={() => setTranslated(!translated)}
        >
          {translated ? '收起翻譯' : '看翻譯'}
        </Button>
      )}
      {own && paragraph.text.length <= maxTranslatedLength && (
        <Button asChild variant="ghost" className="-ml-4 h-11 text-base text-muted-foreground">
          <a href={translateURL(paragraph.text)} target="_blank" rel="noreferrer">
            用 Google 翻譯
          </a>
        </Button>
      )}
      {canReadAloud && (
        <Button variant="ghost" className={cn('h-11 text-base text-muted-foreground', !paragraph.translation && !own && '-ml-4')} onClick={onReadAloud}>
          {isReadAloud ? '停止' : '聽這段'}
        </Button>
      )}
    </section>
  )
}
