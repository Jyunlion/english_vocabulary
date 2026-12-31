import { api, isUnreachable } from '@/lib/api'
import { savedFirst } from '@/lib/outbox'
import { changeKept, forget, keep, kept } from '@/lib/kept-today'
import { continueFrom, startSession, type Queue, type QueueItem, type Session, type Step } from './session'

const slowServerMs = 1500
const storageKey = 'study-round'
const tomorrowKey = 'tomorrow-round'
const stepsKey = 'undo-steps'
const openCardKey = 'open-card'
const dropped: string[] = []

export function keepSession(session: Session) {
  keep(storageKey, session)
}

export function keptSession() {
  return [storageKey, tomorrowKey].map((key) => kept<Session>(key)).find((session) => Array.isArray(session?.pending)) ?? null
}

export function keepSteps(steps: Step[]) {
  keep(stepsKey, steps)
}

export function keptSteps() {
  return kept<Step[]>(stepsKey) ?? []
}

export function keepCardOpen(wordId: number) {
  keep(openCardKey, wordId)
}

export function wasCardOpen(wordId: number | undefined) {
  return wordId !== undefined && kept<number>(openCardKey) === wordId
}

export function forgetOpenCard() {
  forget(openCardKey)
}

function currentQueue() {
  return savedFirst(() => api<Queue>('/queue'))
}

function keepQueue(queue: Queue) {
  const session = continueFrom(startSession(queue), kept<Session>(storageKey)?.pending?.[0])
  keep(storageKey, session, queue.date)
  return session
}

export async function fetchSession() {
  return keepQueue(await currentQueue())
}

export async function keepTomorrow() {
  let droppedBefore = 0
  const queue = await savedFirst(() => {
    droppedBefore = dropped.length
    return api<Queue>('/queue/tomorrow')
  })
  keep(tomorrowKey, startSession(queue), queue.date)
  dropFromKept(dropped.slice(droppedBefore))
  return queue.date
}

export async function loadSession(isReopened = false) {
  const last = keptSession()
  if (!last) return fetchSession()
  if (isReopened && last.pending.length === 0) return last
  try {
    const queue = await (last.pending.length > 0 ? Promise.race([currentQueue(), slowServer()]) : currentQueue())
    if (queue) return keepQueue(queue)
    keepSession(last)
    return last
  } catch (error) {
    if (isUnreachable(error)) return last
    throw error
  }
}

function slowServer() {
  return new Promise<null>((resolve) => window.setTimeout(() => resolve(null), slowServerMs))
}

export function dropFromTomorrow(headword: string) {
  dropped.push(headword)
  dropFromKept([headword])
}

function dropFromKept(headwords: string[]) {
  if (headwords.length === 0) return
  const names = new Set(headwords.map((headword) => headword.toLowerCase()))
  const without = (items: QueueItem[]) => items.filter(({ word }) => !names.has(word.headword.toLowerCase()))
  changeKept<Session>(tomorrowKey, (session) => {
    const pending = without(session.pending)
    return pending.length > 0 ? { ...session, pending, spare: without(session.spare) } : null
  })
}
