import { ChevronDown } from 'lucide-react'
import { DoneMark } from '@/components/done-mark'
import { KeptDetails } from '@/components/kept-details'
import { PlayButton } from '@/components/word/play-button'
import { Meaning, WordDetail } from '@/components/word/word-detail'
import { WordFrequency } from '@/components/word/word-frequency'
import { WordParts } from '@/components/word/word-parts'
import { affixColor, allMeanings, relationLabel, type Related } from '@/lib/book'
import { sensesOf } from '@/lib/sense-here'
import type { useClipPlayer } from '@/lib/use-clip-player'
import type { StudiedWord } from './api'
import { standingLabel } from './standing'
import { trackName } from './place'
import { WordStanding } from './word-standing'

type WordItemProps = { word: StudiedWord; here?: string | null; affix?: string; part?: number; note?: string; showsPage?: boolean; via?: Related | null; example?: string; isTitled?: boolean; player: ReturnType<typeof useClipPlayer> }

function isLetter(affix: string) {
  return affix.length === 1
}

function otherMeanings({ senses }: StudiedWord, here: string) {
  return sensesOf(allMeanings(senses))
    .filter((sense) => sense !== here)
    .join('；')
}

function StandingMark({ word }: { word: StudiedWord }) {
  const label = standingLabel(word)
  if (word.status !== 'firm') return <span>{label}</span>
  return (
    <>
      <span className="sr-only">{label}</span>
      <span aria-hidden className="revealed hidden text-muted-foreground group-open:inline [@media(hover:hover)]:inline">
        {label}
      </span>
      <DoneMark />
    </>
  )
}

export function WordItem({ word, here, affix, part, note, showsPage, via, example, isTitled = false, player }: WordItemProps) {
  return (
    <KeptDetails
      name={`word ${word.id}`}
      className="reveals group"
      summary={
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 py-1.5 leading-snug outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
            <span className="max-w-full min-w-min flex-[1_1_8rem]">
              <span className="flex flex-wrap items-baseline gap-x-3">
                <span lang="en" className={isTitled ? 'sr-only' : 'max-w-full text-xl leading-snug font-bold break-words'}>
                  {word.headword}
                </span>
                {affix && !isLetter(affix) && (
                  <span lang="en" className={part ? affixColor(part) : 'text-muted-foreground'}>
                    {affix}
                  </span>
                )}
              </span>
              {via && (
                <span className="block">
                  {relationLabel[via.relation]}{' '}
                  <span lang="en" className="font-bold">
                    {via.term}
                  </span>{' '}
                  {via.meaning}
                </span>
              )}
              <span className="line-clamp-2 text-muted-foreground group-open:hidden">
                {showsPage && <span className="mr-2.5 text-foreground">第 {word.page} 頁</span>}
                {here && <strong className="text-foreground">{here}</strong>}
                {here ? `，也有「${otherMeanings(word, here)}」的意思` : allMeanings(word.senses)}
              </span>
              {example && (
                <span lang="en" className="block group-open:hidden">
                  {example}
                </span>
              )}
            </span>
            <span className="flex max-w-full shrink-0 items-center gap-2">{note ? <span>{note}</span> : <StandingMark word={word} />}</span>
          </span>
          <ChevronDown aria-hidden className="size-5 shrink-0 group-open:rotate-180" />
        </summary>
      }
    >
      <div className="space-y-4 pb-6 lg:max-w-[40.5rem]">
        <div className="space-y-3 bg-field px-4 pt-1.5 pb-4">
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-lg">{word.pronunciations.map((ipa) => `[${ipa}]`).join(' ')}</span>
            <PlayButton player={player} track={word.track} clip={word.audio} label={`播放 ${word.headword} 的發音`} />
            <WordFrequency word={word} />
          </div>
          <Meaning senses={word.senses} />
          <WordParts parts={word.parts} headword={word.headword} />
          {word.origin && <p className="leading-relaxed">{word.origin}</p>}
        </div>
        <WordDetail word={word} player={player} isDense>
          <p className="flex min-h-11 items-center text-muted-foreground">
            書本第 {word.page} 頁{word.track > 0 && `，${trackName(word.track)}`}
          </p>
        </WordDetail>
        <WordStanding word={word} />
      </div>
    </KeptDetails>
  )
}
