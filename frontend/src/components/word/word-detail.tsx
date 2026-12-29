import { useState, type ReactNode } from 'react'
import { Pointer, RotateCcw } from 'lucide-react'
import { IconLine } from '@/components/icon-line'
import { RelatedTiles } from '@/components/word/related-tiles'
import { WordComparisons } from '@/components/word/word-comparisons'
import { WordFamilies } from '@/components/word/word-families'
import { WordGloss } from '@/components/word/word-gloss'
import { WordNote } from '@/components/word/word-note'
import { WordSentences } from '@/components/word/word-sentences'
import { WordUsage } from '@/components/word/word-usage'
import type { Word } from '@/lib/book'
import { meaningOf, noGlosses, useGlosses } from '@/lib/glosses'
import { hasLookedUp, rememberLookup } from '@/lib/lookup-hint'
import type { Passage } from '@/lib/sense-here'
import type { ClipPlayer } from '@/lib/use-clip-player'
import { useWordNote } from '@/lib/use-word-note'
import { cn } from '@/lib/utils'

type Props = { word: Word; player: ClipPlayer; newSentence?: Word['newSentence']; daysForgotten?: number; hintsLookups?: boolean; isDense?: boolean; children?: ReactNode }

const hardToKeepDays = 3

export function WordDetail({ word, player, newSentence, daysForgotten = 0, hintsLookups = false, isDense = false, children }: Props) {
  const [note, setNote] = useWordNote(word)
  const glosses = useGlosses()
  const [plain, setPlain] = useState<{ word: string; passage: Passage; meaning?: string } | null>(null)
  const needsAnotherWay = !note && daysForgotten >= hardToKeepDays
  const [showsHint] = useState(() => hintsLookups && !hasLookedUp())

  function lookUp(plainWord: string, passage: Passage) {
    rememberLookup()
    setPlain({ word: plainWord, passage })
  }

  return (
    <div className={isDense ? 'space-y-3' : 'space-y-3.5'}>
      {note && <WordNote note={note} onSave={setNote} />}
      {needsAnotherWay && (
        <section aria-label="換個方法記" className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <WordNote note="" isUrged onSave={setNote} />
          <IconLine Icon={RotateCcw} className="text-muted-foreground">
            有 {daysForgotten} 天忘記過
          </IconLine>
        </section>
      )}
      {showsHint && glosses !== noGlosses && <IconLine Icon={Pointer}>點一個字，看它的意思</IconLine>}
      <WordSentences word={word} player={player} newSentence={newSentence} isDense={isDense} onLookup={lookUp}>
        <WordUsage word={word} />
        <WordComparisons word={word} />
      </WordSentences>
      <div>
        <RelatedTiles word={word} onLookup={(term, meaning) => setPlain({ word: term, passage: { text: '' }, meaning })} />
        <WordFamilies word={word} />
        <div className="flex flex-wrap items-center gap-x-5">
          {!note && !needsAnotherWay && <WordNote note="" onSave={setNote} />}
          {children}
        </div>
      </div>
      {plain && <WordGloss {...plain} cardId={word.id} meaning={plain.meaning || meaningOf(glosses, plain.word)} onClose={() => setPlain(null)} />}
    </div>
  )
}

export function Meaning({ senses, isLarge = false }: { senses: Word['senses']; isLarge?: boolean }) {
  return (
    <ul data-opens="meaning" className={cn('space-y-1 text-xl font-bold', isLarge && 'text-[1.625rem] leading-snug short:text-xl sideways:text-xl')}>
      {senses.map((sense, index) => (
        <li key={index}>
          {sense.partOfSpeech && <span className="mr-2 text-base font-normal text-muted-foreground">{sense.partOfSpeech}</span>}
          {sense.meaning}
        </li>
      ))}
    </ul>
  )
}
