import { ChevronDown } from 'lucide-react'
import { KeptDetails } from '@/components/kept-details'
import { PlayButton } from '@/components/word/play-button'
import { Meaning } from '@/components/word/word-detail'
import { WordFrequency } from '@/components/word/word-frequency'
import { WordParts } from '@/components/word/word-parts'
import { affixColor, allMeanings, relationLabel, type Sense } from '@/lib/book'
import { breakdownOf } from '@/lib/breakdown'
import { sensesOf } from '@/lib/sense-here'
import type { ClipPlayer } from '@/lib/use-clip-player'
import type { SearchResult } from './api'
import { StandingMark } from './standing-mark'
import { WordRest } from './word-rest'

const roomForOpened = 160
const openedAfterMs = 100

function showOpened(summary: HTMLElement) {
  const panel = summary.closest('section')
  if (!panel || !summary.closest('details')?.open) return
  const missing = summary.getBoundingClientRect().bottom + roomForOpened - panel.getBoundingClientRect().bottom
  if (missing > 0) panel.scrollTop += missing
}

export function WordGlance({ word, here, player }: { word: SearchResult; here?: string | null; player: ClipPlayer }) {
  const { via, parts, affix, part, origin, headword, pronunciations } = word
  const isTakenApart = Boolean(parts?.length)
  const { story } = breakdownOf(word)
  return (
    <>
      <div className="space-y-3 pb-3 sideways:pb-2">
        <MeaningHere senses={via ? [via] : word.senses} here={here} />
        {via && (
          <div className="border-t pt-1">
            <div className="flex flex-wrap items-center gap-x-1">
              <p>
                <strong lang="en" className="text-xl">
                  {headword}
                </strong>{' '}
                的{relationLabel[via.relation]}字
              </p>
              <PlayButton player={player} track={word.track} clip={word.audio} label={`播放 ${headword} 的發音`} />
            </div>
            <p className="text-muted-foreground">{allMeanings(word.senses)}</p>
          </div>
        )}
        <WordParts parts={parts} headword={headword} origin={origin} foldsStory />
        {!isTakenApart && affix.length > 1 && (
          <p lang="en" className={part ? affixColor(part) : 'text-muted-foreground'}>
            {affix}
          </p>
        )}
        {!isTakenApart && origin && <p className="leading-relaxed">{origin}</p>}
      </div>
      <KeptDetails
        name={`more ${word.id}`}
        className="reveals group border-t"
        summary={
          <summary className="flex min-h-13 cursor-pointer list-none items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset" onClick={({ currentTarget }) => window.setTimeout(() => showOpened(currentTarget), openedAfterMs)}>
            <span className="flex-1 font-bold">例句和用法</span>
            <span className="flex shrink-0 items-center gap-2">
              <StandingMark word={word} isNamed />
            </span>
            <ChevronDown aria-hidden className="size-5 shrink-0 group-open:rotate-180" />
          </summary>
        }
      >
        <div className="space-y-4 pt-1 pb-6 lg:max-w-[40.5rem]">
          <div className="flex flex-wrap items-center gap-x-3">
            <span className="text-lg">{pronunciations.map((ipa) => `[${ipa}]`).join(' ')}</span>
            <WordFrequency word={word} />
          </div>
          {isTakenApart && story && <p className="leading-relaxed">{story}</p>}
          <WordRest word={word} player={player} />
        </div>
      </KeptDetails>
    </>
  )
}

function MeaningHere({ senses, here }: { senses: Sense[]; here?: string | null }) {
  const chosen = senses.find(({ meaning }) => sensesOf(meaning).some((sense) => sense === here))
  if (!here || !chosen) return <Meaning senses={senses} isLarge />
  const others = senses
    .map((sense) => ({ ...sense, meaning: sensesOf(sense.meaning).filter((meaning) => meaning !== here).join('；') }))
    .filter(({ meaning }) => meaning !== '')
  return (
    <div>
      <Meaning senses={[{ ...chosen, meaning: here }]} isLarge />
      {others.length > 0 && (
        <p className="mt-1 text-muted-foreground">
          其他意思：
          {others.map(({ partOfSpeech, meaning }) => (partOfSpeech && partOfSpeech !== chosen.partOfSpeech ? `${partOfSpeech} ${meaning}` : meaning)).join('；')}
        </p>
      )}
    </div>
  )
}
