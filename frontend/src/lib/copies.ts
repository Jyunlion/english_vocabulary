import { api, isUnreachable } from '@/lib/api'
import { studyDay } from '@/lib/kept-today'

const cacheName = 'content-copies'
const savedOnHeader = 'X-Saved-On'
const askedAtHeader = 'X-Asked-At'
const slowNetworkMs = 4000

export const offlineCopyPath = '/offline-copy'

let timesForgotten = 0

export async function saveCopy(path: string, value: unknown, day = studyDay(), askedAt = Date.now()) {
  if (!('caches' in window)) return
  const saved = await find(path)
  if (saved && askedAtOf(saved) > askedAt && askedAtOf(saved) <= Date.now()) return
  const cache = await caches.open(cacheName)
  await cache.put(keyOf(path), new Response(JSON.stringify(value), { headers: { [savedOnHeader]: day, [askedAtHeader]: String(askedAt) } }))
}

export function copyKeeper() {
  const askedBefore = timesForgotten
  const askedAt = Date.now()
  return async (path: string, value: unknown, day = studyDay()) => {
    if (askedBefore === timesForgotten) await saveCopy(path, value, day, askedAt)
  }
}

export async function savedCopy<T>(path: string) {
  const response = await find(path)
  return response && ((await response.json()) as T)
}

export async function copySavedOn(path: string) {
  return (await find(path))?.headers.get(savedOnHeader)
}

export async function forgetCopy(path: string) {
  if (!('caches' in window)) return
  const cache = await caches.open(cacheName)
  await cache.delete(keyOf(path))
}

export async function forgetCopies() {
  timesForgotten += 1
  if ('caches' in window) await caches.delete(cacheName)
}

type Sources<T> = { load?: () => Promise<T>; otherwise?: () => Promise<T | undefined> }

export async function withCopy<T>(path: string, { load = () => api<T>(path), otherwise }: Sources<T> = {}): Promise<T> {
  const keepCopy = copyKeeper()
  const fresh = load().then((value) => {
    void keepCopy(path, value).catch(() => undefined)
    return value
  })
  const copy = async () => {
    const isOutdated = otherwise !== undefined && (await isOlderThanOfflineCopy(path))
    return (isOutdated ? await otherwise() : undefined) ?? (await savedCopy<T>(path)) ?? (await otherwise?.())
  }
  return withFallback(fresh, copy)
}

export async function withFallback<T>(fresh: Promise<T>, copy: () => Promise<T | undefined>): Promise<T> {
  let timer: number | undefined
  const slow = new Promise<T>((resolve) => {
    timer = window.setTimeout(() => void copy().then((value) => value !== undefined && resolve(value), () => undefined), slowNetworkMs)
  })
  try {
    return await Promise.race([fresh, slow])
  } catch (error) {
    const value = isUnreachable(error) ? await copy().catch(() => undefined) : undefined
    if (value === undefined) throw error
    return value
  } finally {
    window.clearTimeout(timer)
  }
}

async function isOlderThanOfflineCopy(path: string) {
  const [page, everything] = await Promise.all([find(path), find(offlineCopyPath)])
  if (!page || !everything) return false
  const gap = askedAtOf(everything) - askedAtOf(page)
  return gap > 0 || (gap === 0 && savedOnOf(everything) > savedOnOf(page))
}

function askedAtOf({ headers }: Response) {
  return Number(headers.get(askedAtHeader) ?? 0)
}

function savedOnOf({ headers }: Response) {
  return headers.get(savedOnHeader) ?? ''
}

async function find(path: string) {
  if (!('caches' in window)) return undefined
  return caches.match(keyOf(path), { cacheName })
}

function keyOf(path: string) {
  return `/copies${path}`
}
