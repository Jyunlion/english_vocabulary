import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { KeyHint } from '@/components/key-hint'
import { Button } from '@/components/ui/button'
import { AffixDetail } from '@/components/word/affix-detail'
import { RelatedDetail, RelatedPrompt } from '@/components/word/related-prompt'
import { PartsPrompt } from '@/components/word/parts-prompt'
import { SavedDetail } from '@/components/word/saved-detail'
import { SoundPrompt } from '@/components/word/sound-prompt'
import { Highlighted } from '@/components/word/highlighted'
import { SentencePrompt } from '@/components/word/sentence-prompt'
import { Meaning, WordDetail } from '@/components/word/word-detail'
import { WordHeading } from '@/components/word/word-heading'
import { WordPartsGuide } from '@/components/word/word-parts-guide'
import { WordParts } from '@/components/word/word-parts'
import { isAutoPlayOn } from '@/lib/auto-play'
import type { Section } from '@/lib/book'
import { isProceedKey } from '@/lib/shortcuts'
import { useClipPlayer } from '@/lib/use-clip-player'
import { useDoubleTapGuard } from '@/lib/use-double-tap'
import { cn } from '@/lib/utils'
import { AffixIntroduction } from './affix-introduction'
import type { QueueItem, Rating } from './session'

const spaceAboveFooter = 40
const partsSpreadMs = 300

export type Choice = { value: Rating; label: string; shortcut: string; hint?: string | null }

export type Clue = 'word' | 'parts' | 'sentence' | 'new-sentence' | 'sound'

type CardProps = {
  item: Pick<QueueItem, 'mode' | 'word' | 'introduction' | 'learnedOnPage' | 'daysForgotten'> & { section?: Section }
  choices: Choice[]
  startRevealed: boolean
  clue?: Clue
  withSentence?: boolean
  onShowWord?: () => void
  onLearned: () => void
  onKnown?: () => void
  onRated: (rating: Rating) => void
}

function exampleWithFocus({ examples }: QueueItem['word']) {
  return examples.find(({ focus }) => focus && focus.length > 0) ?? null
}

function hiddenBelow(content: HTMLElement | null, footer: HTMLElement | null) {
  if (!content || !footer) return 0
  return content.getBoundingClientRect().bottom - footer.getBoundingClientRect().top
}

export function Card({ item, choices, startRevealed, clue = 'word', withSentence = false, onShowWord, onLearned, onKnown, onRated }: CardProps) {
  const { word, section, mode, introduction, learnedOnPage, daysForgotten } = item
  const [revealed, setRevealed] = useState(startRevealed || mode === 'learn')
  const [meaningFirst, setMeaningFirst] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const meaning = useRef<HTMLUListElement>(null)
  const footer = useRef<HTMLElement>(null)
  const player = useClipPlayer()
  const newSentence = clue === 'new-sentence' || (withSentence && mode === 'review') ? word.newSentence : null
  const context = withSentence && !revealed ? (newSentence ?? exampleWithFocus(word)) : null
  const asked = clue === 'new-sentence' ? (newSentence ?? exampleWithFocus(word)) : clue === 'sentence' ? exampleWithFocus(word) : null
  const sentence = revealed ? null : asked
  const sound = clue === 'sound' && !revealed ? word.audio : null

  const asksParts = clue === 'parts' && !revealed
  const hidesHeading = Boolean(asksParts || sentence || sound)

  const isIntroduced = (mode === 'learn' || Boolean(learnedOnPage)) && Boolean(introduction)

  const unlessDoubleTap = useDoubleTapGuard(revealed)

  const { play } = player
  useEffect(() => {
    if (word.audio && (sound || (revealed && isAutoPlayOn()))) void play(word.track, word.audio, false)
  }, [revealed, sound, word, play])

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [])

  useLayoutEffect(() => {
    if (mode === 'learn' && meaning.current?.offsetHeight && hiddenBelow(meaning.current, footer.current) > -spaceAboveFooter) setMeaningFirst(true)
  }, [mode])

  useEffect(() => {
    if (!revealed || mode === 'learn') return
    const timer = window.setTimeout(() => {
      const hidden = hiddenBelow(meaning.current, footer.current)
      if (hidden > 0) window.scrollBy(0, hidden + spaceAboveFooter)
    }, partsSpreadMs)
    return () => window.clearTimeout(timer)
  }, [revealed, mode])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      if (event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLInputElement) return
      if (isProceedKey(event)) {
        event.preventDefault()
        if (!revealed) setRevealed(true)
        else if (mode === 'learn') onLearned()
      }
      if (event.key.toLowerCase() === 'p' && word.audio && !sentence && !asksParts) void player.play(word.track, word.audio)
      const rating = choices.find(({ shortcut }) => shortcut === event.key)
      if (rating && revealed && mode === 'review') onRated(rating.value)
      if (rating?.value === 'easy' && mode === 'learn') onKnown?.()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  return (
    <>
      <div className={cn('flex-1', revealed && 'sideways:grid sideways:grid-cols-2 sideways:content-start')}>
        {isIntroduced && section && introduction ? (
          <div className="col-span-full">
            <AffixIntroduction section={section} introduction={introduction} />
          </div>
        ) : null}
        {learnedOnPage ? <p className="col-span-full px-5 pb-6 text-muted-foreground sm:px-8">這個單字你在書本第 {learnedOnPage} 頁學過，這裡又出現一次。</p> : null}
        <section className="min-w-0 space-y-7 bg-field px-5 py-8 sideways:py-4 sm:px-8">
          {sentence && <SentencePrompt example={sentence} />}
          {sound && <SoundPrompt player={player} track={word.track} clip={sound} onShowWord={onShowWord} />}
          {hidesHeading && (
            <h1 ref={heading} tabIndex={-1} className="sr-only">
              想想是哪個單字
            </h1>
          )}
          {asksParts && (word.relatedTo ? <RelatedPrompt term={word.headword} origin={word.relatedTo} senses={word.senses} /> : <PartsPrompt word={word} />)}
          {!hidesHeading && (
            <>
              <WordHeading ref={heading} word={word} player={player} offersAutoPlay />
              {meaningFirst && <Meaning senses={word.senses} />}
              {revealed && <WordParts parts={word.parts} headword={word.headword} />}
              {context && (
                <p lang="en" className="text-xl leading-relaxed">
                  <Highlighted example={context} />
                </p>
              )}
              {!revealed && <p className={cn('text-xl font-bold', !context && 'min-h-15 sm:min-h-16')}>是什麼意思？</p>}
            </>
          )}
        </section>
        {revealed && (
          <div className="min-w-0 space-y-7 px-5 py-7 sideways:py-4 sm:px-8">
            {word.relatedTo ? (
              <RelatedDetail term={word.headword} origin={word.relatedTo} senses={word.senses} />
            ) : word.listedAffix ? (
              <AffixDetail word={word} />
            ) : word.isSaved ? (
              <SavedDetail word={word} />
            ) : (
              <WordDetail word={word} player={player} meaningRef={meaning} showsMeaning={!meaningFirst} newSentence={newSentence} daysForgotten={daysForgotten} />
            )}
            {isIntroduced && <p>例句裡看不懂的字，點一下就看得到意思。</p>}
            {isIntroduced && <WordPartsGuide opens="first-time" />}
            {!word.isSaved && !word.listedAffix && (
              <p className="text-muted-foreground">
                {section && (
                  <>
                    <span lang="en">{section.affix}</span>，
                  </>
                )}
                書本第 {word.page} 頁
              </p>
            )}
          </div>
        )}
      </div>
      <footer ref={footer} className="sticky bottom-0 bg-background before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-10 before:bg-linear-to-t before:from-background before:to-transparent px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-8">
        {player.failure && (
          <p role="alert" className="mb-3 text-destructive">
            {player.failure}
          </p>
        )}
        {!revealed && (
          <Button className="h-14 w-full text-lg" onClick={unlessDoubleTap(() => setRevealed(true))}>
            看答案
          </Button>
        )}
        {revealed && mode === 'learn' && (
          <div className="@container">
            <div className="flex flex-wrap gap-2">
              {onKnown && (
                <Button variant="outline" className="h-16 flex-1 flex-col gap-0.5 text-lg leading-tight @max-[15.25rem]:h-12 @max-[15.25rem]:px-1 @max-[15.25rem]:text-base" aria-keyshortcuts="3" onClick={unlessDoubleTap(onKnown)}>
                  <span>早就會了</span>
                  <span className="text-sm font-normal opacity-80 @max-[15.25rem]:hidden">約半個月後確認</span>
                </Button>
              )}
              <Button className="h-16 flex-1 text-lg @max-[15.25rem]:h-12 @max-[15.25rem]:px-1 @max-[15.25rem]:text-base" onClick={unlessDoubleTap(onLearned)}>
                下一個
              </Button>
            </div>
          </div>
        )}
        {revealed && mode === 'review' && (
          <div className="@container">
            <div className="grid auto-cols-fr gap-2 @min-[15.25rem]:grid-flow-col">
              {choices.map(({ value, label, shortcut, hint }) => (
                <Button
                  key={value}
                  variant={value === 'recalled' ? 'default' : 'outline'}
                  className="h-16 flex-col gap-0.5 px-1 text-lg leading-tight @max-[15.25rem]:h-12 @max-[15.25rem]:flex-row @max-[15.25rem]:gap-3"
                  aria-keyshortcuts={shortcut}
                  onClick={unlessDoubleTap(() => onRated(value))}
                >
                  <span>
                    {label}
                    <KeyHint className="ml-2">{shortcut}</KeyHint>
                  </span>
                  {hint && <span className="text-sm font-normal opacity-80">{hint}</span>}
                </Button>
              ))}
            </div>
          </div>
        )}
      </footer>
    </>
  )
}
