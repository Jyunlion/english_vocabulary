import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { withCopy } from '@/lib/copies'
import { copyFirst } from '@/lib/copy-first'
import { baseForms } from '@/lib/glosses'
import { saveLater, savedFirst, waitingUnder } from '@/lib/outbox'
import { createUUID } from '@/lib/uuid'

export type Sentence = { text: string; translation: string; source: string }
export type KeptSentence = Sentence & { id: string; keptAt?: string }

const queryKey = ['kept-sentences']
const path = '/kept-sentences'
export const longestKept = 1000

const sentencesIn = ({ sentences }: { sentences: KeptSentence[] }) => withWaitingSentences(sentences)

export const keptSentencesFirst = copyFirst(queryKey, path, sentencesIn)

export function useKeptSentences() {
  return useQuery({
    queryKey,
    queryFn: async () => sentencesIn(await withCopy<{ sentences: KeptSentence[] }>(path, { load: () => savedFirst(() => api<{ sentences: KeptSentence[] }>(path)) })),
    networkMode: 'always',
  })
}

export function withWaitingSentences(kept: KeptSentence[], waiting: Pick<ReturnType<typeof waitingUnder>[number], 'path' | 'method' | 'body'>[] = waitingUnder(path)) {
  return newestFirst(waiting.reduce((sentences, { path: changed, method, body }) => {
    const id = changed.slice(path.length + 1)
    const others = sentences.filter((sentence) => sentence.id !== id)
    return method === 'DELETE' ? others : [{ id, ...(body as Sentence) }, ...others]
  }, kept))
}

const notKeptYet = '9999'

export function newestFirst(sentences: KeptSentence[]) {
  return sentences.toSorted((a, b) => (b.keptAt ?? notKeptYet).localeCompare(a.keptAt ?? notKeptYet))
}

export function keptWordIn(text: string, word: string) {
  const wanted = word.toLowerCase()
  const phraseAt = text.toLowerCase().indexOf(wanted)
  if (wanted.includes(' ')) return phraseAt < 0 ? [] : [text.slice(phraseAt, phraseAt + wanted.length)]
  const words = text.match(/[A-Za-z-]+/g) ?? []
  return [...new Set(words)].filter((found) => [found.toLowerCase(), ...baseForms(found.toLowerCase())].includes(wanted))
}

export function useKeepSentence() {
  const queryClient = useQueryClient()

  function change(update: (sentences: KeptSentence[]) => KeptSentence[]) {
    queryClient.setQueryData<KeptSentence[]>(queryKey, (sentences = []) => update(sentences))
  }

  function refresh() {
    void queryClient.invalidateQueries({ queryKey })
  }

  function keep({ text, translation, source }: Sentence, before?: Pick<KeptSentence, 'id' | 'keptAt'>) {
    const id = before?.id ?? createUUID()
    const sentence = { text, translation, source, ...(before?.keptAt && { keptAt: before.keptAt }) }
    change((sentences) => newestFirst([{ id, ...sentence }, ...sentences]))
    saveLater(`${path}/${id}`, 'PUT', sentence, refresh)
  }

  function drop(id: string) {
    change((sentences) => sentences.filter((sentence) => sentence.id !== id))
    saveLater(`${path}/${id}`, 'DELETE', undefined, refresh)
  }

  return { keep, drop }
}

export function useKeptToggle(sentence: Sentence) {
  const { data: kept } = useKeptSentences()
  const { keep, drop } = useKeepSentence()
  const mine = kept?.find(({ text }) => text === sentence.text)
  const canKeep = kept !== undefined && sentence.text.length <= longestKept && sentence.translation.length <= longestKept
  return { isKept: mine !== undefined, toggle: canKeep ? () => (mine ? drop(mine.id) : keep(sentence)) : null }
}

export function sentencesNamed(sentences: KeptSentence[], text: string, readings: { title: string; translation: string }[] = []) {
  const typed = text.trim().toLowerCase()
  if (typed.length < 2) return []
  const translations = new Map(readings.map(({ title, translation }) => [title, translation]))
  return sentences.filter((sentence) => [sentence.text, sentence.translation, sentence.source, translations.get(sentence.source) ?? ''].some((part) => part.toLowerCase().includes(typed)))
}
