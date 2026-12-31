import { useSyncExternalStore } from 'react'
import { api, ApiError } from '@/lib/api'
import { studyDay } from '@/lib/kept-today'
import { createUUID } from '@/lib/uuid'

type Entry = { id: string; path: string; method: 'PUT' | 'DELETE'; body?: unknown; day?: string; headers?: Record<string, string> }
type State = { waiting: number; stuck: boolean; isStorageFull: boolean }

const storageKey = 'unsaved-study'
const retryDelaysMs = [2000, 5000, 15_000, 30_000]
const requestTimeoutMs = 15_000
const retryableStatuses = [0, 401, 408, 429]

let unstored: Entry[] | null = null
let state: State = { waiting: read().length, stuck: false, isStorageFull: false }
let sending: Promise<void> | null = null
let retryTimer: number | undefined
let failures = 0
const subscribers = new Set<() => void>()
const savedCallbacks = new Map<string, (response: never) => void>()

export function saveLater<T>(path: string, method: Entry['method'], body?: unknown, onSaved?: (response: T) => void, headers?: Entry['headers']) {
  const entry: Entry = { id: createUUID(), path, method, body, day: studyDay(), headers }
  if (onSaved) savedCallbacks.set(entry.id, onSaved)
  write([...read(), entry])
  if (!state.stuck) void sendWaiting()
}

export function waitingBody<T>(path: string) {
  return read().findLast((entry) => entry.path === path)?.body as T | undefined
}

export function isWaiting(path: string) {
  return read().findLast((entry) => entry.path === path)?.method === 'PUT'
}

export function waitingMethod(path: string) {
  return read().findLast((entry) => entry.path === path)?.method
}

export function waitingCount() {
  return read().length
}

export function waitingUnder(path: string) {
  return read().filter((entry) => entry.path.startsWith(`${path}/`))
}

export function waitingText({ waiting, isStorageFull }: Pick<State, 'waiting' | 'isStorageFull'>) {
  if (isStorageFull) return `現在連不上網站，這台裝置的空間又滿了，${waiting} 筆紀錄存不下來。連上以前，請先不要關掉這個網站。`
  return `現在連不上網站，${waiting} 筆紀錄先存在這台裝置，連上後會自動儲存。`
}

export function sendWaiting(): Promise<void> {
  window.clearTimeout(retryTimer)
  sending ??= sendAll().finally(() => {
    sending = null
  })
  return sending
}

export async function savedFirst<T>(load: () => Promise<T>): Promise<T> {
  await sendWaiting()
  const { length } = read()
  if (length > 0) throw new ApiError(0, `還有 ${length} 筆學習紀錄先存在這台裝置，連上後會自動儲存。`)
  return load()
}

export function useOutbox() {
  return useSyncExternalStore(subscribe, () => state)
}

async function sendAll() {
  for (let [entry] = read(); entry; [entry] = read()) {
    try {
      const response = await withTimeout(api(entry.path, entry.method, entry.body, headersOf(entry)))
      savedCallbacks.get(entry.id)?.(response as never)
    } catch (error) {
      if (!(error instanceof ApiError) || shouldRetry(error.status)) {
        scheduleRetry()
        return
      }
    }
    remove(entry.id)
  }
  failures = 0
  update({ ...state, waiting: 0, stuck: false })
}

function headersOf({ day, headers }: Entry) {
  return { ...headers, ...(day && day !== studyDay() && { 'Study-Day': day }) }
}

function shouldRetry(status: number) {
  return status >= 500 || retryableStatuses.includes(status)
}

function scheduleRetry() {
  const delay = retryDelaysMs[Math.min(failures, retryDelaysMs.length - 1)]
  failures += 1
  retryTimer = window.setTimeout(() => void sendWaiting(), delay)
  update({ ...state, waiting: read().length, stuck: true })
}

function remove(id: string) {
  failures = 0
  savedCallbacks.delete(id)
  const rest = read().filter((entry) => entry.id !== id)
  write(rest)
  update({ ...state, waiting: rest.length, stuck: false })
}

function withTimeout<T>(request: Promise<T>) {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new ApiError(0, '伺服器太久沒有回應。')), requestTimeoutMs)
    request.then(resolve, reject).finally(() => window.clearTimeout(timer))
  })
}

function read(): Entry[] {
  if (unstored) return unstored
  try {
    return JSON.parse(localStorage.getItem(storageKey) ?? '[]') as Entry[]
  } catch {
    return []
  }
}

function write(entries: Entry[]) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(entries))
    unstored = null
  } catch {
    unstored = entries
  }
  update({ ...state, waiting: entries.length, isStorageFull: unstored !== null })
}

function update(next: State) {
  if (next.waiting === state.waiting && next.stuck === state.stuck && next.isStorageFull === state.isStorageFull) return
  state = next
  subscribers.forEach((notify) => notify())
}

function subscribe(notify: () => void) {
  subscribers.add(notify)
  return () => {
    subscribers.delete(notify)
  }
}

window.addEventListener('online', () => void sendWaiting())
