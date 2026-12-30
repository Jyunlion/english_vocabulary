import { useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { Bookmark, Ellipsis, ExternalLink, Square, Volume2 } from 'lucide-react'
import { RevealButton } from '@/components/reveal-button'
import { Button } from '@/components/ui/button'
import type { Glosses } from '@/lib/glosses'
import { translateURL } from '@/lib/translate'
import { canReadAloud } from '@/lib/use-read-aloud'
import { cn } from '@/lib/utils'
import type { Paragraph, Slip } from './api'
import type { Shape } from './genre'
import { FieldRow } from './genre-sheet'
import { useKeptSentences } from './kept-sentences'
import { LookupText } from './lookup-text'
import { ParagraphSentences } from './paragraph-sentences'

const maxTranslatedLength = 4000
const cueClass = 'relative -my-2 ml-0 h-9 gap-0.5 px-0 has-[>svg]:px-0 align-middle text-sm text-muted-foreground after:absolute after:-inset-x-2 after:-inset-y-1'
const toolClass = '-my-2 size-11 rounded-full'

type Props = {
  title: string
  paragraph: Paragraph
  shape: Shape
  own: boolean
  slips: Slip[]
  notLearned: Set<string>
  forgotten: Set<string>
  isReadAloud: boolean
  isFolded: boolean
  isLookingUp: boolean
  onReadAloud: () => void
  glosses: Glosses
  onLookup: (text: string, spelled: string) => void
  onPlainLookup: (word: string) => void
}

function isOnWordOrControl(target: EventTarget) {
  return target instanceof Element && target.closest('a, button, .lookup') !== null
}

export function ReadingParagraph({ title, paragraph, shape, own, slips, notLearned, forgotten, glosses, isReadAloud, isFolded, isLookingUp, onReadAloud, onLookup, onPlainLookup }: Props) {
  const [translated, setTranslated] = useState(false)
  const [showsTools, setShowsTools] = useState(false)
  const [isKeeping, setIsKeeping] = useState(false)
  const [isOpen, setIsOpen] = useState(!isFolded)
  const closesLookup = useRef(false)
  const { data: kept = [] } = useKeptSentences()
  const hasKept = kept.some(({ text }) => paragraph.text.includes(text))
  if (!isOpen) {
    return (
      <section data-paragraph className="scroll-mt-4 pt-4">
        <RevealButton onClick={() => setIsOpen(true)}>看前情提要</RevealButton>
      </section>
    )
  }

  const { heading, fields, speaker, greeting, body, closing } = shape
  const withLookups = (text: string) => <LookupText paragraph={{ ...paragraph, text }} glosses={glosses} notLearned={notLearned} forgotten={forgotten} onLookup={onLookup} onPlainLookup={onPlainLookup} />

  function toggleTools({ target }: MouseEvent) {
    if (closesLookup.current || isOnWordOrControl(target) || window.getSelection()?.isCollapsed === false) return
    setShowsTools(!showsTools)
  }

  function toggleTranslation() {
    setTranslated(!translated)
    setShowsTools(!translated)
  }

  return (
    <section data-paragraph className={cn('reveals scroll-mt-4 pt-4', speaker && 'flex flex-col pt-3')} data-revealed={showsTools || isReadAloud || isKeeping}>
      {heading && (
        <p lang="en" className="pb-3 text-lg leading-snug font-bold wrap-anywhere">
          {withLookups(heading)}
        </p>
      )}
      {speaker && (
        <p lang="en" className={cn('px-1 pb-1 text-sm font-bold', speaker.isOnRight && 'self-end')}>
          {withLookups(speaker.name)}
          {speaker.time && <span className="ml-2 font-normal text-muted-foreground">{speaker.time}</span>}
          <span className="sr-only">: </span>
        </p>
      )}
      <div
        className={cn(speaker && 'max-w-[88%] rounded-2xl px-4 py-2.5', speaker && (speaker.isOnRight ? 'self-end rounded-tr-none border border-foreground/40' : 'self-start rounded-tl-none border border-transparent bg-field'))}
        onPointerDown={() => {
          closesLookup.current = isLookingUp
        }}
        onClick={toggleTools}
      >
        {fields.length > 0 && (
          <div className={cn('pb-3', !heading && '-mx-4 -mt-4 mb-3 bg-field px-4 sm:-mx-7 sm:px-7')}>
            {fields.map((field) => (
              <FieldRow key={field.label} field={field}>
                {withLookups(field.value)}
              </FieldRow>
            ))}
          </div>
        )}
        <p lang="en" className={cn('text-lg wrap-anywhere', speaker ? 'leading-[1.7]' : 'leading-[1.85]')}>
          {greeting && withLookups(greeting)}
          {greeting && body && <br />}
          {body && withLookups(body)}
          {closing && (
            <>
              {withLookups(closing.phrase)}
              <br />
              <span className="font-bold">{withLookups(closing.name)}</span>
            </>
          )}
          <span className="[word-spacing:0.5rem]"> </span>
          <span lang="zh-Hant" className="whitespace-nowrap">
            {paragraph.translation && (
              <RevealButton isOpen={translated} label={translated ? '收起翻譯' : '看翻譯'} className={cueClass} onClick={toggleTranslation}>
                {translated ? '收起' : '翻譯'}
              </RevealButton>
            )}
            {own && paragraph.text.length <= maxTranslatedLength && (
              <Button asChild variant="ghost" className={cueClass}>
                <a href={translateURL(paragraph.text)} target="_blank" rel="noreferrer" aria-label="用 Google 翻譯">
                  翻譯
                  <ExternalLink aria-hidden className="size-4" />
                </a>
              </Button>
            )}
            <Tools hasCue={own}>
              {canReadAloud && (
                <Button variant="ghost" size="icon" className={toolClass} aria-label={isReadAloud ? '停止' : '聽這段'} title={isReadAloud ? '停止' : '聽這段'} onClick={onReadAloud}>
                  {isReadAloud ? <Square className="size-4.5" fill="currentColor" /> : <Volume2 className="size-4.5" />}
                </Button>
              )}
              <Button variant={isKeeping ? 'secondary' : 'ghost'} size="icon" className={toolClass} aria-label="留下句子" title="留下句子" aria-expanded={isKeeping} onClick={() => setIsKeeping(!isKeeping)}>
                <Bookmark className="size-4.5" fill={hasKept ? 'currentColor' : 'none'} />
              </Button>
            </Tools>
          </span>
        </p>
        {slips.map((slip) => (
          <SlipNote key={slip.start} slip={slip} written={paragraph.text.slice(slip.start, slip.end)} />
        ))}
        {translated && <p className="mt-2 leading-relaxed">{paragraph.translation}</p>}
      </div>
      {isKeeping && <ParagraphSentences paragraph={paragraph} source={title} />}
    </section>
  )
}

function Tools({ hasCue, children }: { hasCue: boolean; children: ReactNode }) {
  return (
    <span className="relative ml-1 inline-flex items-center align-middle text-muted-foreground">
      <Ellipsis aria-hidden data-tap={hasCue || undefined} className="reveal-cue tap-cue pointer-events-none left-3 size-5" />
      <span className="revealed tap-revealed inline-flex">{children}</span>
    </span>
  )
}

function SlipNote({ slip: { word, used, instead }, written }: { slip: Slip; written: string }) {
  return (
    <p className="mt-2 border-l-4 border-foreground pl-4">
      「<span lang="en">{written}</span>」可能接錯了：<b lang="en">{word}</b> 後面{instead ? <>通常接 <b lang="en">{instead}</b></> : '直接接名詞'}，不接 <span lang="en">{used}</span>。
    </p>
  )
}
