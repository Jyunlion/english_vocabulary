import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BookOpenText, ChevronDown, ExternalLink, ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { RowLink } from '@/components/row-link'
import { SideColumn } from '@/components/side-column'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { SentencesUsing } from '@/components/word/sentences-using'
import { SaveWord } from '@/components/word/save-word'
import { ReadAloudButton } from '@/components/word/read-aloud-button'
import { WordPartsGuide } from '@/components/word/word-parts-guide'
import { commonWordsMeaning } from '@/lib/common-words'
import { dictionaryForm, meaningOf, useGlosses, type Glosses } from '@/lib/glosses'
import { chineseCharacters } from '@/lib/similar-meanings'
import { useSummary } from '@/lib/summary'
import { closestSpellings } from '@/lib/typos'
import { useClipPlayer, type ClipPlayer } from '@/lib/use-clip-player'
import { useIsWide } from '@/lib/use-is-wide'
import { cn } from '@/lib/utils'
import { searchQuery, useAffixes, useReadings, useSections, type SearchResult } from './api'
import { KeptSentenceList } from './kept-sentence-list'
import { sentencesNamed, useKeptSentences } from './kept-sentences'
import { placeIn } from './place'
import { exampleWith } from './offline-copy'
import { workWordsFor } from '@/lib/work-words'
import { translateURL } from '@/lib/translate'
import { PlaceResults } from './place-results'
import { FoundParts } from './found-parts'
import { matchingGroups, matchingSections } from './groups'
import { StoryRows } from './reading-list'
import { rankedPassages, storiesNamed, storyKindsNamed } from './stories'
import { WordColumns } from './word-columns'
import { WordItem } from './word-item'

const typingPauseMs = 250
const shownAtFirst = 30
const mostFound = 100
const mostEveryday = 5
const englishWord = /^[a-z][a-z'’-]+$/

export function SearchResults({ text }: { text: string }) {
  const settled = withoutHyphens(useSettled(text))
  const place = placeIn(settled)
  return place ? <PlaceResults text={settled} place={place} /> : <Matches settled={settled} />
}

function Matches({ settled }: { settled: string }) {
  const { sections, groups } = useMatches(settled)
  const { data: readings = [] } = useReadings()
  const stories = storiesNamed(readings, settled)
  const { data: keptSentences = [] } = useKeptSentences()
  const kept = sentencesNamed(keptSentences, settled, readings)
  const [droppedIn, setDroppedIn] = useState<string | null>(null)
  const listsKept = kept.length > 0 || droppedIn === settled
  const learnedThroughPage = useSummary().data?.learnedThroughPage ?? 0
  const isWide = useIsWide()
  const player = useClipPlayer()
  const asksAboutParts = ['字首', '字根', '字尾'].includes(settled.trim())
  const glosses = useGlosses()
  const plainMeaning = meaningOf(glosses, settled.trim())
  const closest = useMemo(() => closestSpellings(Object.keys(glosses), settled), [glosses, settled])
  const workWords = workWordsFor(settled)
  const sameMeaning = useMemo(() => [...new Set([...Object.keys(workWordsFor(settled)), ...commonWordsMeaning(glosses, settled)])].slice(0, mostEveryday), [glosses, settled])
  const kinds = storyKindsNamed(readings, settled)
  const asksInChinese = chineseCharacters(settled).size > 0
  const results = useQuery(searchQuery(settled))
  return (
    <QueryState query={results}>
      {({ words: found, similar, passages: foundPassages = [] }) => {
        const passages = rankedPassages(foundPassages, readings, learnedThroughPage).filter(({ readingId }) => !stories.some(({ id }) => id === readingId))
        const isCommonWord = plainMeaning !== null && (similar || found.length === 0)
        const words = isCommonWord ? [] : found
        const typed = settled.trim().toLowerCase()
        const isOnlyRelated = !similar && words.length > 0 && Object.hasOwn(glosses, typed) && words.every(({ headword, via }) => headword.toLowerCase() !== typed && via?.term.toLowerCase() !== typed)
        const isMisspelt = !isCommonWord && (similar || found.length === 0)
        const suggested = isMisspelt ? (asksInChinese ? sameMeaning : closest).filter((spelling) => !found.some(({ headword }) => headword.toLowerCase() === spelling)) : []
        const everyday = asksInChinese && !similar && words.length > 0 ? sameMeaning.filter((spelling) => !words.some(({ headword }) => headword.toLowerCase() === spelling)) : []
        const isNotFound = !asksAboutParts && !isCommonWord && suggested.length === 0 && words.length === 0 && sections.length + groups.length + stories.length + kinds.length === 0 && !listsKept
        const isUnknownPhrase = isNotFound && wordsOfPhrase(settled).length > 1
        const namesStory = stories.length > 0 && wordsOfPhrase(settled).length > 1
        const storyList = stories.length + kinds.length > 0 && (
          <section className={namesStory ? 'mb-8' : 'mt-8'}>
            <h2 className="mb-2 text-xl font-bold">短文</h2>
            {kinds.map((kind) => (
              <RowLink key={kind.title} to={`/book?list=${encodeURIComponent(kind.title)}`} Icon={BookOpenText}>
                {kind.title}，{kind.stories.length} 篇
              </RowLink>
            ))}
            {stories.length > 0 && <StoryRows readings={stories} />}
          </section>
        )
        const partList = groups.length + sections.length > 0 && <FoundParts groups={groups} sections={sections} />
        const keptList = listsKept && (
          <section className="mt-8">
            <h2 className="mb-2 text-xl font-bold">留下來的句子</h2>
            <KeptSentenceList key={settled} sentences={kept} namesSource onDropped={() => setDroppedIn(settled)} />
          </section>
        )
        const passageList = !isCommonWord && passages.length > 0 && <Passages passages={passages} />
        const isFound = !similar && words.length > 0
        const count = `${new Set(words.map(({ headword }) => headword.toLowerCase())).size} 個${words.length >= mostFound ? '以上' : ''}`
        const hasAnswer = isCommonWord || suggested.length > 0 || words.length > 0
        const hasSide = isWide && Boolean(storyList || keptList || passageList || (hasAnswer && partList))
        const answer = (
          <>
            {plainMeaning !== null && (isCommonWord || isOnlyRelated) && (
              <EverydayMeaning key={`meaning-${settled}`} word={settled.trim()} meaning={plainMeaning} isInBook={!isCommonWord}>
                {isCommonWord && <SaveWord term={dictionaryForm(glosses, settled.trim())} focus="" meaning={plainMeaning} sentence="" />}
              </EverydayMeaning>
            )}
            <p role="status" className={cn((isCommonWord || isFound) && 'sr-only')}>
              {isCommonWord && `「${settled.trim()}」不是這本書的單字，一般的意思是：${plainMeaning}`}
              {isOnlyRelated && `「${settled.trim()}」一般的意思是：${plainMeaning}。`}
              {suggested.length > 0 && (asksInChinese ? `這本書沒有「${settled}」，意思相近的常用字：` : `找不到「${settled}」，拼法接近的常用字：`)}
              {isNotFound && passages.length > 0 && `沒有意思是「${settled}」的單字，不過下面的短文用到了。`}
              {isNotFound && passages.length === 0 && `這本書裡找不到「${settled}」。${isUnknownPhrase ? '可以只找其中一個字：' : '可以檢查拼法，或換個意思找。'}`}
              {similar && !isCommonWord && suggested.length === 0 && `找不到「${settled}」，${asksInChinese ? '意思' : '拼法'}接近的有：`}
              {isFound && `找到 ${count}單字。`}
            </p>
            {isCommonWord && <SentencesUsing key={`using-${settled}`} word={settled} className="mt-5" />}
            {isNotFound && englishWord.test(typed) && (
              <div key={settled} className="mt-3 flex flex-wrap items-center gap-3">
                <Button asChild variant="outline" className="h-12 text-base">
                  <a href={translateURL(typed)} target="_blank" rel="noreferrer">
                    <ExternalLink aria-hidden className="size-5" />用 Google 翻譯
                  </a>
                </Button>
                <SaveWord term={typed} focus="" meaning={null} sentence="" />
              </div>
            )}
            {isUnknownPhrase && passages.length === 0 && <WordsOfPhrase phrase={settled} />}
            {suggested.length > 0 && (
              <>
                <EverydayWords spellings={suggested} meanings={{ ...glosses, ...workWords }} className="mt-3 mb-6" />
                {words.length > 0 && <p>這本書裡{asksInChinese ? '意思' : '拼法'}接近的單字：</p>}
              </>
            )}
            {isFound && (
              <div className="flex items-baseline gap-x-3">
                <h2 className="text-xl font-bold">單字</h2>
                <span aria-hidden className="text-muted-foreground tabular-nums">
                  {count}
                </span>
              </div>
            )}
            {words.length > 0 && <FoundWords key={settled} typed={settled} words={words} isSplit={!hasSide} player={player} />}
            {everyday.length > 0 && (
              <section className="mt-8">
                <h2 className="mb-2 text-xl font-bold">書以外的常用字</h2>
                <EverydayWords spellings={everyday} meanings={{ ...glosses, ...workWords }} />
              </section>
            )}
          </>
        )
        const failure = player.failure && (
          <p role="alert" className="sticky bottom-(--bottom-nav,0px) bg-background py-4 text-destructive">
            {player.failure}
          </p>
        )
        if (hasSide) {
          return (
            <div className="grid grid-cols-[minmax(0,1.7fr)_minmax(15rem,1fr)] gap-x-10 xl:gap-x-14">
              <div className="min-w-0">
                {asksAboutParts && <WordPartsGuide opens="always" />}
                {!hasAnswer && partList}
                {answer}
                {failure}
              </div>
              <SideColumn className="*:*:mt-0 *:*:mb-8">
                {hasAnswer && partList}
                {storyList}
                {keptList}
                {passageList}
              </SideColumn>
            </div>
          )
        }
        return (
          <>
            {namesStory && storyList}
            {asksAboutParts && <WordPartsGuide opens="always" />}
            {partList}
            {answer}
            {keptList}
            {!namesStory && storyList}
            {passageList}
            {failure}
          </>
        )
      }}
    </QueryState>
  )
}

function EverydayMeaning({ word, meaning, isInBook, children }: { word: string; meaning: string; isInBook: boolean; children: ReactNode }) {
  return (
    <div className="mb-6 max-w-[39.5rem] bg-field px-5 pt-3 pb-2">
      <div aria-hidden>
        <p className="flex flex-wrap items-baseline gap-x-3">
          <b lang="en" className="text-xl wrap-anywhere">
            {word}
          </b>
          {!isInBook && <span className="text-sm text-muted-foreground">書裡沒有</span>}
        </p>
        <p className="text-2xl leading-snug font-bold">{meaning}</p>
      </div>
      <div className="mt-1 flex flex-wrap items-start gap-x-6">
        <ReadAloudButton text={word} label="聽這個字" />
        {children}
      </div>
    </div>
  )
}

function FoundWords({ typed, words, isSplit, player }: { typed: string; words: SearchResult[]; isSplit: boolean; player: ClipPlayer }) {
  const [showsAll, setShowsAll] = useState(false)
  const shown = showsAll ? words : words.slice(0, shownAtFirst)
  return (
    <>
      <WordColumns words={shown} isSplit={isSplit} className="mt-2">
        {(word) => <WordItem word={word} affix={isTyped(word.affix, typed) ? undefined : word.affix} part={word.part} showsPage={words.some(({ id, headword }) => id !== word.id && headword === word.headword)} via={word.via} example={exampleWith(word, typed)} player={player} />}
      </WordColumns>
      {shown.length < words.length && (
        <Button variant="outline" className="mt-4 h-12 text-base" onClick={() => setShowsAll(true)}>
          看其他 {words.length - shown.length} 個
          <ChevronDown aria-hidden className="size-5" />
        </Button>
      )}
    </>
  )
}

const passagesAtFirst = 3

function Passages({ passages }: { passages: ReturnType<typeof rankedPassages> }) {
  const [showsAll, setShowsAll] = useState(false)
  const shown = showsAll ? passages : passages.slice(0, passagesAtFirst)
  return (
    <section className="mt-8">
      <h2 className="mb-2 text-xl font-bold">短文裡的句子</h2>
      <ul className="border-t">
        {shown.map(({ story, text, translation }) => (
          <li key={story.id} className="border-b">
            <Link to={`/readings/${story.id}`} className="flex items-center gap-3 py-2.5 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <span className="min-w-0 flex-1">
                {text && (
                  <span lang="en" className="block text-lg leading-snug">
                    {text}
                  </span>
                )}
                {translation}
                <span className="block text-sm text-muted-foreground">
                  <span lang="en">{story.title}</span> {story.translation}
                </span>
              </span>
              <ChevronRight aria-hidden className="size-5 shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
      {shown.length < passages.length && (
        <Button variant="outline" className="mt-4 h-12 text-base" onClick={() => setShowsAll(true)}>
          再看 {passages.length - shown.length} 篇
        </Button>
      )}
    </section>
  )
}

const shortestKeyword = 3

function wordsOfPhrase(phrase: string) {
  const words = phrase.match(/[A-Za-z]+(?:['’][A-Za-z]+)*/g) ?? []
  return words.length > 1 ? [...new Set(words.filter(({ length }) => length >= shortestKeyword))] : []
}

function WordsOfPhrase({ phrase }: { phrase: string }) {
  return (
    <ul className="mt-2 flex flex-wrap gap-x-5">
      {wordsOfPhrase(phrase).map((word) => (
        <li key={word}>
          <Link to={`/book?q=${encodeURIComponent(word)}`} lang="en" className="inline-flex min-h-11 items-center font-bold underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            {word}
          </Link>
        </li>
      ))}
    </ul>
  )
}

function EverydayWords({ spellings, meanings, className }: { spellings: string[]; meanings: Glosses; className?: string }) {
  return (
    <ul className={cn('max-w-[39.5rem] border-t', className)}>
      {spellings.map((spelling) => (
        <li key={spelling} className="border-b">
          <Link to={`/book?q=${encodeURIComponent(spelling)}`} className="flex min-h-12 items-center gap-3 py-1.5 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <span className="flex flex-1 flex-wrap items-baseline gap-x-3">
              <span lang="en" className="text-xl leading-snug font-bold">
                {spelling}
              </span>
              <span className="text-muted-foreground">{meanings[spelling]}</span>
            </span>
            <ChevronRight aria-hidden className="size-5 shrink-0" />
          </Link>
        </li>
      ))}
    </ul>
  )
}

function isTyped(affix: string, typed: string) {
  return affix.toLowerCase().replaceAll('-', '') === typed.trim().toLowerCase().replaceAll('-', '')
}

function useMatches(text: string) {
  const { data: sections = [] } = useSections()
  const { data: affixes = [] } = useAffixes()
  const translations = Object.fromEntries(affixes.map(({ affix, translation }) => [affix, translation]))
  return { sections: matchingSections(sections, text, translations), groups: matchingGroups(sections, text) }
}

function withoutHyphens(text: string) {
  return text.trim().replace(/^-+|-+$/g, '') || text
}

function useSettled(text: string) {
  const [settled, setSettled] = useState(text)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), typingPauseMs)
    return () => clearTimeout(timer)
  }, [text])
  return settled
}
