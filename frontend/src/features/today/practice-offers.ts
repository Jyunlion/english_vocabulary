import { useSyncExternalStore } from 'react'
import { useIsFetching } from '@tanstack/react-query'
import { useAffixes, useReadings } from '@/features/book/api'
import { episodeOf, exercisesIn, isDialogue, missedPassage, nextEpisode, nextFromWork } from '@/features/book/stories'
import { startedReading } from '@/features/book/reading-place'
import { useSavedWords, waitingWords } from '@/features/book/saved-words'
import { affixRound } from '@/features/learned/affix-practice'
import { useBeyondWords } from '@/features/learned/beyond-words'
import { chosenWords, firmKey, useLearned, useRelatedTerms } from '@/features/learned/api'
import { canListen } from '@/features/learned/clips'
import { examSize, isExamDue, keptExam, startsAnew } from '@/features/learned/exam'
import { useExamResults } from '@/features/learned/exam-api'
import { doneToday, listeningPath, practiceLeft } from '@/features/learned/kept-practice'
import { listeningCount, listeningKey } from '@/features/learned/listening-words'
import { canMixUses, mixedSize, mixedUsesKey, weakestInMix } from '@/features/learned/mixed-uses'
import { isAnswering } from '@/features/learned/kept-questions'
import { missedUseCount } from '@/features/learned/missed-uses'
import { useSyncedUses } from '@/features/learned/synced-uses'
import { standingsByUse, usePaths } from '@/features/learned/use-results'
import { isAutoPlayOn } from '@/lib/auto-play'
import { isCopyBeingRenewed } from '@/lib/copy-first'
import { keep, kept } from '@/lib/kept-today'
import { useOutbox } from '@/lib/outbox'
import { reviewStyle } from '@/lib/review-style'
import type { Summary } from '@/lib/summary'
import { isPreparingExam } from '@/lib/target-date'
import type { Loading } from '@/lib/use-settled'

export type Offer = { name: string; lead: string; action: string; to: string; state?: object }

const storageKey = 'passed-offers'
const passListeners = new Set<() => void>()
const episodeOffer = 'episode'
const readingOffers = [episodeOffer, 'work-reading']
const fewestForUses = 30
const fewestBeyond = 3
const playlistPath = listeningPath('recent')
const daysBetweenPlaylists = 3
const daysBetweenFirstGuesses = 2
const daysBetweenLetters = 2
const daysBetweenGuesses = 5
const daysBetweenFirm = 3
const daysBetweenHearing = 3
const fewestFirm = 5
const sameWhenRepeated = [playlistPath, 'forgotten', 'word-forms', 'patterns', 'collocations', 'near-synonyms', listeningKey, mixedUsesKey, 'beyond', firmKey]

const renewedSources = ['saved-words', 'related-terms', 'beyond-words', 'affixes', 'learned', 'exam-results', 'use-answers']

export function useOffersLoading(): Loading {
  const loadingCount = useIsFetching({ predicate: ({ queryKey, state }) => (renewedSources.includes(String(queryKey[0])) ? state.dataUpdatedAt === 0 : queryKey[0] === 'readings' && state.status === 'pending') })
  return { isPending: loadingCount > 0, fetchStatus: loadingCount > 0 ? 'fetching' : 'idle' }
}

export function usePracticeOffers({ forgottenCount, learnedCount, learnedThroughPage, date, targetDate }: Summary, { showsCopies = false } = {}): Offer[] | null {
  const { waiting } = useOutbox()
  const canTakeExam = learnedCount >= examSize
  const saved = useSavedWords()
  const related = useRelatedTerms(waiting === 0)
  const affixes = useAffixes()
  const beyond = useBeyondWords(waiting === 0)
  const learned = useLearned()
  const results = useExamResults(canTakeExam)
  const syncedUses = useSyncedUses()
  const readings = useReadings()
  const sources = [saved, related, beyond, affixes, learned, results]
  if ([readings, ...sources].some(({ isLoading }) => isLoading)) return null
  if (!showsCopies && (syncedUses.isLoading || sources.some(isCopyBeingRenewed))) return null

  const savedCount = waitingWords(saved.data ?? []).length
  const affixCount = affixRound(affixes.data ?? []).length
  const { guessed = 0, words: guessable = [] } = beyond.data ?? {}
  const missedUses = missedUseCount()
  const passage = missedPassage(readings.data ?? [], date)
  const episode = nextEpisode(readings.data ?? [])
  const letter = nextFromWork(readings.data ?? [], learnedThroughPage)
  const { wordForms = [], patterns = [], collocations = [], nearSynonyms = [], firmWords = [] } = learned.data ?? {}
  const terms = related.data ?? { related: [], waiting: 0 }
  const hasMoreTerms = terms.waiting > terms.related.length
  const hasStartedExam = keptExam()?.submitted === false
  const isExamOffered = hasStartedExam || (canTakeExam && results.data !== undefined && isExamDue(results.data, date))

  const listening = learned.data ? listeningCount(learned.data) : 0
  const standings = standingsByUse()
  const weakest = standings.length > 1 ? standings[0] : undefined

  const uses = [
    wordForms.length > 0 && { clue: 'word-form', name: 'word-forms', lead: '句子裡要用哪個詞性？', action: `選詞性 ${wordForms.length} 題`, to: usePaths['word-form'] },
    patterns.length > 0 && { clue: 'preposition', name: 'patterns', lead: '後面接哪個介系詞？', action: `選介系詞 ${patterns.length} 題`, to: usePaths.preposition },
    collocations.length > 0 && { clue: 'collocation', name: 'collocations', lead: '和哪個字一起用？', action: `選搭配 ${collocations.length} 題`, to: usePaths.collocation },
    nearSynonyms.length > 0 && { clue: 'near-synonym', name: 'near-synonyms', lead: '意思很像，句子裡用哪一個？', action: `選單字 ${nearSynonyms.length} 題`, to: usePaths['near-synonym'] },
  ].filter((use) => use !== false).filter(() => learnedCount >= fewestForUses)
  const hearing = listening > 0 && { clue: 'heard-sentence', name: listeningKey, lead: '聽例句，選出聽到的單字', action: `聽 ${listening} 句`, to: usePaths['heard-sentence'] }
  const isHearingWeakest = hearing && weakest?.clue === hearing.clue
  const isHearingDay = hearing && !isHearingWeakest && reviewStyle() === 'mixed' && Number(date.slice(-2)) % daysBetweenHearing === 2
  const isHearingFirst = hearing && !isHearingWeakest && !isHearingDay && isAutoPlayOn()

  const canMix = learnedCount >= fewestForUses && learned.data !== undefined && canMixUses(learned.data)
  const weakestMixed = learned.data && canMix ? weakestInMix(learned.data) : undefined
  const isMixFirst = weakestMixed !== undefined && weakestMixed.clue === weakest?.clue
  const weakestUse = isMixFirst ? undefined : (isHearingWeakest ? hearing : uses.find(({ clue }) => clue === weakest?.clue))
  const mixed = canMix && {
    name: mixedUsesKey,
    lead: weakestMixed ? `「${weakestMixed.name}」最近錯得多，多考幾題` : '詞性、介系詞、搭配、意思相近的',
    action: `混著考 ${mixedSize} 題`,
    to: '/practice/mixed-uses',
  }

  const recent = learned.data ? chosenWords(learned.data, 'recent') : []
  const playing = isAutoPlayOn() && canListen(recent) && {
    name: playlistPath,
    lead: '用聽的，複習最近學的單字和例句',
    action: `連續播放 ${recent.length} 個`,
    to: playlistPath,
  }
  const isPlayingFirst = Number(date.slice(-2)) % daysBetweenPlaylists === 0

  const isGuessingFirst = Number(date.slice(-2)) % (guessed === 0 ? daysBetweenFirstGuesses : daysBetweenGuesses) === 0
  const guessing = guessable.length >= fewestBeyond && {
    name: 'beyond',
    lead: `用學過的字首字根，猜書外的字${guessed > 0 ? `（猜對過 ${guessed} 個）` : ''}`,
    action: `猜 ${guessable.length} 個`,
    to: '/practice/beyond',
  }

  const isFirmFirst = Number(date.slice(-2)) % daysBetweenFirm === 1
  const recalling = firmWords.length >= fewestFirm && { name: firmKey, lead: '看中文，想得出英文嗎？', action: `想 ${firmWords.length} 個`, to: `/practice/${firmKey}` }

  const isPreparing = isPreparingExam({ date, targetDate })
  const isLetterDay = Number(date.slice(-2)) % daysBetweenLetters === 0
  const working = letter !== undefined && letter.id !== startedReading() && {
    name: 'work-reading',
    lead: letterLead(letter),
    ...(isDialogue(letter) && isAutoPlayOn() ? { action: '用聽的', to: `/readings/${letter.id}/listening` } : { action: '讀這一篇', to: `/readings/${letter.id}` }),
  }

  const isEpisodeStarted = episode !== undefined && episode.id === startedReading()
  const reading = episode !== undefined && episode.page <= learnedThroughPage && !isAnswering(episode.id) && {
    name: episodeOffer,
    lead: episode.translation,
    action: `${isEpisodeStarted ? '接著讀' : '讀'}第 ${episodeOf(episode)} 集`,
    to: `/readings/${episode.id}`,
    state: { resumes: isEpisodeStarted },
  }

  const offers = [
    !isPreparing && reading,
    missedUses > 0 && { name: 'missed-uses', lead: '上次答錯的用法題', action: `再考這 ${missedUses} 個`, to: '/practice/missed-uses' },
    passage !== undefined && { name: 'missed-passage', lead: `「${passage.title}」上次錯了 ${passage.missed} ${passage.unit}${passage.later > 0 ? `，之後還有 ${passage.later} 篇` : ''}`, action: `再做一次${passage.kind}`, to: `/readings/${passage.id}/${passage.path}` },
    isPreparing && isLetterDay && working,
    isGuessingFirst && guessing,
    hasStartedExam && { name: 'exam', lead: '小考還沒交卷', action: '接著考', to: '/exam' },
    !isGuessingFirst && guessed === 0 && guessing,
    isPlayingFirst && playing,
    isFirmFirst && recalling,
    isHearingDay && hearing,
    isMixFirst && mixed,
    weakest !== undefined && weakestUse !== undefined && { ...weakestUse, lead: `「${weakest.name}」最近錯得最多，${weakest.total} 題第一次就對 ${weakest.right} 題` },
    isPreparing && !isMixFirst && mixed,
    isPreparing && !isLetterDay && working,
    isPreparing && reading,
    savedCount > 0 && { name: 'saved', lead: '自己收的單字', action: `練這 ${savedCount} 個`, to: '/practice/saved' },
    forgottenCount > 0 && { name: 'forgotten', lead: '忘記過不只一天', action: `練常忘的 ${forgottenCount} 個`, to: '/practice/forgotten' },
    !isFirmFirst && recalling,
    isExamOffered && !hasStartedExam && { name: 'exam', lead: '想知道還記得多少？', action: `小考 ${examSize} 題`, to: '/exam', state: startsAnew },
    !isGuessingFirst && guessed > 0 && guessing,
    !isPreparing && !isMixFirst && mixed,
    !isPreparing && working,
    ...weakestFirst(uses.filter((use) => use !== weakestUse)),
    isHearingFirst && hearing,
    !isPlayingFirst && playing,
    terms.related.length > 0 && {
      name: 'related',
      lead: '學過的單字的衍生字和同義字',
      action: `${hasMoreTerms ? '先練' : '練這'} ${terms.related.length} 個`,
      to: '/practice/related',
    },
    affixCount > 0 && { name: 'affixes', lead: '學過的字首字根', action: `練 ${affixCount} 個`, to: '/practice/affixes' },
    !isHearingWeakest && !isHearingDay && !isHearingFirst && hearing,
  ]
  const done = doneToday().filter((name) => sameWhenRepeated.includes(name))
  return offers.filter((offer) => offer !== false).filter(({ name }) => name === 'exam' || (practiceLeft(name) === 0 && !done.includes(name)))
}

function weakestFirst<Use extends { clue: string }>(uses: Use[]): Use[] {
  const order = standingsByUse().map(({ clue }) => clue as string)
  const placeOf = ({ clue }: Use) => (order.includes(clue) ? order.indexOf(clue) : order.length)
  return uses.toSorted((a, b) => placeOf(a) - placeOf(b))
}

export function useIsEpisodeOffered(summary: Summary) {
  const offers = usePracticeOffers(summary)
  const passed = usePassedOffers()
  return firstNotPassed(offers ?? [], passed)?.name === episodeOffer
}

export function isReadingOffer(name: string) {
  return readingOffers.includes(name)
}

export function firstNotPassed(offers: Offer[], passed: string[]) {
  return offers.find(({ name }) => !passed.includes(name)) ?? offers.at(0)
}

export function afterPassingOffer(offers: Offer[], passed: string[], name: string) {
  const later = [...passed, name]
  return offers.every((offer) => later.includes(offer.name)) ? [] : later
}

function passedOffers() {
  return kept<string[]>(storageKey) ?? []
}

export function keepPassedOffers(names: string[]) {
  keep(storageKey, names)
  for (const update of passListeners) update()
}

function onPass(update: () => void) {
  passListeners.add(update)
  return () => passListeners.delete(update)
}

export function usePassedOffers() {
  useSyncExternalStore(onPass, () => localStorage.getItem(storageKey))
  return passedOffers()
}

export function letterLead(letter: Parameters<typeof exercisesIn>[0] & { translation: string }) {
  const exercises = exercisesIn(letter)
  return `${letter.translation}${exercises ? `，有${exercises}` : ''}`
}
