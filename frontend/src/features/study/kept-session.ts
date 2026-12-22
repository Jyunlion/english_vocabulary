import { api, isUnreachable } from '@/lib/api'
import { savedFirst } from '@/lib/outbox'
import { forget, keep, kept } from '@/lib/kept-today'
import { startSession, type Queue, type Session } from './session'

const storageKey = 'study-round'
const tomorrowKey = 'tomorrow-round'
const undoKey = 'undo-step'

export type UndoStep = { before: Session; reviewPath: string | null }

export function keepSession(session: Session) {
  keep(storageKey, session)
}

export function keptSession() {
  return kept<Session>(storageKey) ?? kept<Session>(tomorrowKey)
}

export function keepUndo(step: UndoStep | null) {
  if (step) keep(undoKey, step)
  else forget(undoKey)
}

export function keptUndo() {
  return kept<UndoStep>(undoKey)
}

export async function fetchSession() {
  const session = startSession(await savedFirst(() => api<Queue>('/queue')))
  keepSession(session)
  return session
}

export async function keepTomorrow() {
  const queue = await savedFirst(() => api<Queue>('/queue/tomorrow'))
  keep(tomorrowKey, startSession(queue), queue.date)
  return queue.date
}

export async function loadSession() {
  try {
    return await fetchSession()
  } catch (error) {
    const session = keptSession()
    if (session && isUnreachable(error)) return session
    throw error
  }
}
