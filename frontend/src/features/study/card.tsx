import { useEffect, useRef, useState } from 'react'
import { ArrowDownToLine, BookOpen, ListChecks } from 'lucide-react'
import { IconLine } from '@/components/icon-line'
import { KeyHint } from '@/components/key-hint'
import { Button } from '@/components/ui/button'
import { AffixDetail } from '@/components/word/affix-detail'
import { AnswerSpot } from '@/components/word/answer-spot'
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
import { keepHeardToday } from '@/lib/review-style'
import { isProceedKey } from '@/lib/shortcuts'
import { useClipPlayer } from '@/lib/use-clip-player'
import { useDoubleTapGuard } from '@/lib/use-double-tap'
import { cn } from '@/lib/utils'
import { AffixIntroduction } from './affix-introduction'
import { useOpening } from './use-opening'
import type { QueueItem, Rating } from './session'

export type Choice = { value: Rating; label: string; shortcut: string; hint?: string | null }

export type Clue = 'word' | 'parts' | 'sentence' | 'new-sentence' | 'sound'

type CardProps = {
  item: Pick<QueueItem, 'mode' | 'word' | 'introduction' | 'learnedOnPage' | 'daysForgotten' | 'confirmsKnown'> & { section?: Section }
  choices: Choice[]
  startRevealed: boolean
  clue?: Clue
  withSentence?: boolean
  fillsScreen?: boolean
  onShowWord?: () => void
  soundWaitsForTap?: boolean
  onLearned: () => void
  onKnown?: () => void
  onPostponed?: () => void
  onRated: (rating: Rating) => void
}

function exampleWithFocus({ examples }: QueueItem['word']) {
  return examples.find(({ focus }) => focus && focus.length > 0) ?? null
}

export function Card({ item, choices, startRevealed, clue = 'word', withSentence = false, fillsScreen = false, onShowWord, soundWaitsForTap = false, onLearned, onKnown, onPostponed, onRated }: CardProps) {
  const { word, section, mode, introduction, learnedOnPage, daysForgotten, confirmsKnown } = item
  const [revealed, setRevealed] = useState(startRevealed || mode === 'learn')
  const heading = useRef<HTMLHeadingElement>(null)
  const field = useRef<HTMLElement>(null)
  const rememberLayout = useOpening(field, revealed)
  const player = useClipPlayer()
  const [hasPlayed, setHasPlayed] = useState(!soundWaitsForTap)
  const [playsBySelf] = useState(!soundWaitsForTap)
  const newSentence = clue === 'new-sentence' || (withSentence && mode === 'review') ? word.newSentence : null
  const context = withSentence && !revealed ? (newSentence ?? exampleWithFocus(word)) : null
  const asked = clue === 'new-sentence' ? (newSentence ?? exampleWithFocus(word)) : clue === 'sentence' ? exampleWithFocus(word) : null
  const sentence = revealed ? null : asked
  const sound = clue === 'sound' && !revealed ? word.audio : null

  const asksParts = clue === 'parts' && !revealed
  const hidesHeading = Boolean(asksParts || sentence || sound)

  const asksForWord = clue === 'parts' || Boolean(asked) || (clue === 'sound' && Boolean(word.audio))
  const isOpened = revealed && !startRevealed && mode === 'review'

  const isFront = fillsScreen && !revealed

  const isIntroduced = (mode === 'learn' || Boolean(learnedOnPage)) && Boolean(introduction)
  const isStarting = section?.part === 1

  const hasOwnDetail = Boolean(word.relatedTo || word.listedAffix || word.isSaved)

  const hasParts = Boolean(word.parts?.length)
  const origin = hasOwnDetail ? null : word.origin

  const unlessDoubleTap = useDoubleTapGuard(revealed)

  function reveal() {
    if (fillsScreen) rememberLayout()
    setRevealed(true)
  }

  function playWord() {
    if (!word.audio) return
    if (sound) {
      keepHeardToday()
      setHasPlayed(true)
    }
    void player.play(word.track, word.audio)
  }

  const { play } = player
  useEffect(() => {
    if (word.audio && ((sound && playsBySelf) || (revealed && isAutoPlayOn()))) void play(word.track, word.audio, false)
  }, [revealed, sound, playsBySelf, word, play])

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [])

  useEffect(() => {
    if (!isOpened) return
    const answer = asksForWord ? heading.current : document.querySelector<HTMLElement>('[data-answer]')
    answer?.focus({ preventScroll: true })
  }, [isOpened, asksForWord])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      if (event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLInputElement) return
      if (isProceedKey(event)) {
        event.preventDefault()
        if (!revealed) reveal()
        else if (mode === 'learn') onLearned()
      }
      if (event.key.toLowerCase() === 'p' && !sentence && !asksParts) playWord()
      const rating = choices.find(({ shortcut }) => shortcut === event.key)
      if (rating && revealed && mode === 'review') onRated(rating.value)
      if (rating?.value === 'easy' && mode === 'learn') onKnown?.()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const actions = (
    <>
      {mode === 'learn' && onPostponed && (
        <Button variant="ghost" className="-ml-3 h-11 text-base text-muted-foreground" onClick={unlessDoubleTap(onPostponed)}>
          <ArrowDownToLine aria-hidden className="size-5" />
          放到最後再學
        </Button>
      )}
      {!word.isSaved && !word.listedAffix && (
        <IconLine Icon={BookOpen} className="min-h-11 items-center text-muted-foreground">
          第 {word.page} 頁{section && <span lang="en" className="ml-3">{section.affix}</span>}
        </IconLine>
      )}
    </>
  )

  return (
    <>
      <div className={cn('above-footer flex-1', fillsScreen && 'flex flex-col', revealed && 'sideways:grid sideways:grid-cols-2 sideways:content-start')}>
        {isIntroduced && section && introduction ? (
          <div className="col-span-full">
            <AffixIntroduction section={section} introduction={introduction} />
          </div>
        ) : null}
        {learnedOnPage ? <IconLine Icon={BookOpen} className="col-span-full px-5 pb-4 text-muted-foreground sm:px-8">第 {learnedOnPage} 頁學過，書裡又出現一次</IconLine> : null}
        {confirmsKnown && <IconLine Icon={ListChecks} className="col-span-full px-5 pb-4 text-muted-foreground sm:px-8">早就會了的，確認一次</IconLine>}
        <section
          ref={field}
          className={cn(
            'min-w-0 bg-field px-5 sideways:space-y-3 sideways:py-3 sm:px-8',
            fillsScreen && revealed ? 'space-y-3.5 pt-2 pb-3.5' : 'space-y-5 pt-6 pb-5',
            fillsScreen && '@container relative isolate',
            isFront && 'flex flex-1 flex-col before:flex-2 after:flex-3',
          )}
        >
          {fillsScreen && <span data-cover aria-hidden className="absolute inset-0 -z-10 m-0 origin-top-left bg-field" />}
          {sentence && <SentencePrompt example={sentence} />}
          {sound && <SoundPrompt hasPlayed={hasPlayed} onPlay={playWord} onShowWord={onShowWord} isLarge={fillsScreen} />}
          {hidesHeading && (
            <h1 ref={heading} tabIndex={-1} className="sr-only">
              想想是哪個單字
            </h1>
          )}
          {asksParts && (word.relatedTo ? <RelatedPrompt term={word.headword} origin={word.relatedTo} senses={word.senses} /> : <PartsPrompt word={word} />)}
          {!hidesHeading && (
            <>
              <WordHeading ref={heading} word={word} player={player} offersAutoPlay size={isFront ? 'front' : fillsScreen ? 'fitted' : undefined} />
              {revealed && !hasOwnDetail && (
                <AnswerSpot>
                  <Meaning senses={word.senses} isLarge={fillsScreen} />
                </AnswerSpot>
              )}
              {revealed && (hasParts || origin) && (
                <div data-opens="parts">
                  <WordParts parts={word.parts} headword={word.headword} origin={origin ?? undefined} storyClassName="text-lg sideways:text-base" />
                </div>
              )}
              {context && (
                <p lang="en" className={cn('text-xl leading-relaxed', fillsScreen && 'text-2xl [@media(max-height:40rem)]:text-xl sideways:text-lg sideways:leading-normal')}>
                  <Highlighted example={context} />
                </p>
              )}
              {!revealed && (
                <p data-opens="meaning" className={fillsScreen ? 'text-lg text-muted-foreground' : cn('text-xl font-bold', !context && 'min-h-15 sm:min-h-16')}>
                  是什麼意思？
                </p>
              )}
            </>
          )}
        </section>
        {revealed && (
          <div className={cn('min-w-0 space-y-3.5 px-5 pt-3.5 pb-2 sideways:py-4 sm:px-8', isIntroduced && isStarting && 'shows-lookups')}>
            {word.relatedTo ? (
              <RelatedDetail term={word.headword} origin={word.relatedTo} senses={word.senses} />
            ) : word.listedAffix ? (
              <AffixDetail word={word} />
            ) : word.isSaved ? (
              <SavedDetail word={word} />
            ) : (
              <WordDetail word={word} player={player} newSentence={newSentence} daysForgotten={daysForgotten} hintsLookups={isIntroduced && isStarting}>
                {actions}
              </WordDetail>
            )}
            {hasOwnDetail && actions}
            {isIntroduced && isStarting && <WordPartsGuide opens="first-time" />}
          </div>
        )}
      </div>
      <footer className={cn('sticky bottom-0 bg-background before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-6 before:bg-linear-to-t before:to-transparent px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-8', fillsScreen && 'z-2', isFront ? 'before:from-field' : 'before:from-background')}>
        {player.failure && (
          <p role="alert" className="mb-3 text-destructive">
            {player.failure}
          </p>
        )}
        {!revealed && (
          <Button className={cn('w-full text-lg', fillsScreen ? 'h-16 sideways:h-12' : 'h-14')} onClick={unlessDoubleTap(reveal)}>
            看答案
            <KeyHint>空白鍵</KeyHint>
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
