import { api, isUnreachable } from '@/lib/api'
import { savedFirst } from '@/lib/outbox'
import { forget, keep, kept } from '@/lib/kept-today'
import { continueFrom, startSession, type Queue, type Session, type Step } from './session'

const slowServerMs = 1500
const storageKey = 'study-round'
const tomorrowKey = 'tomorrow-round'
const stepsKey = 'undo-steps'
const openCardKey = 'open-card'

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
  const queue = await savedFirst(() => api<Queue>('/queue/tomorrow'))
  keep(tomorrowKey, startSession(queue), queue.date)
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
