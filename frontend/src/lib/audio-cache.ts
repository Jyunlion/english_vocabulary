import { ApiError } from './api'
import { decodeRecording, type Recording } from './recording'

const maxTracks = 8
const longestDownloadMs = 30_000
const listenerDays = 7
const dayMs = 24 * 60 * 60 * 1000
const storageKey = 'listened-at'

const recordings = new Map<number, Promise<Recording>>()
let upcoming: number[] = []
let listening = hasListenedLately()

export function markListening() {
  rememberListening()
  if (listening) return
  listening = true
  void loadUpcoming()
}

export function loadRecording(track: number) {
  const loaded = recordings.get(track)
  if (loaded) return loaded
  const loading = download(track)
  recordings.set(track, loading)
  loading.catch(() => recordings.delete(track))
  const [oldest] = recordings.keys()
  if (recordings.size > maxTracks) recordings.delete(oldest)
  return loading
}

export async function isStored(track: number) {
  const loaded = await recordings.get(track)?.catch(() => null)
  return Boolean(loaded ?? (await storedCopy(track)))
}

async function storedCopy(track: number) {
  try {
    const copy = await fetch(audioPath(track), { cache: 'only-if-cached', mode: 'same-origin' })
    return copy.ok ? copy : null
  } catch {
    return null
  }
}

export async function preloadAudio(tracks: number[], expectsSound: boolean) {
  upcoming = tracks
  if (listening || expectsSound) await loadUpcoming()
}

async function loadUpcoming() {
  for (const track of new Set(upcoming)) {
    try {
      await loadRecording(track)
    } catch {
      return
    }
  }
}

function audioPath(track: number) {
  return `/api/audio/${track}`
}

async function download(track: number) {
  const response = await fetch(audioPath(track), { signal: AbortSignal.timeout(longestDownloadMs) }).catch(() => storedCopy(track))
  if (!response) throw new ApiError(0, `audio track ${track}: unreachable`)
  if (!response.ok) throw new Error(`audio track ${track}: ${response.status}`)
  const content = await response.arrayBuffer().catch(() => {
    throw new ApiError(0, `audio track ${track}: interrupted`)
  })
  return decodeRecording(content)
}

function hasListenedLately() {
  try {
    return Date.now() - Number(localStorage.getItem(storageKey) ?? 0) < listenerDays * dayMs
  } catch {
    return false
  }
}

function rememberListening() {
  try {
    localStorage.setItem(storageKey, String(Date.now()))
  } catch {
    return
  }
}
