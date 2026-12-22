import { api, ApiError } from '@/lib/api'
import { savedFirst } from '@/lib/outbox'
import { keep, kept } from '@/lib/kept-today'
import { startSession, type Queue, type Session } from './session'

const storageKey = 'study-round'

export function keepSession(session: Session) {
  keep(storageKey, session)
}

export function keptSession() {
  return kept<Session>(storageKey)
}

export async function fetchSession() {
  const session = startSession(await savedFirst(() => api<Queue>('/queue')))
  keepSession(session)
  return session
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

export function isUnreachable(error: unknown) {
  return error instanceof ApiError && error.status === 0
}
