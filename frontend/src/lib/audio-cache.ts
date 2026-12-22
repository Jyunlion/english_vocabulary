const maxTracks = 8

const sources = new Map<number, string>()
const loading = new Set<number>()
let upcoming: number[] = []
let listening = false

export function markListening() {
  if (listening) return
  listening = true
  void loadUpcoming()
}

export function audioSource(track: number) {
  return sources.get(track) ?? `/api/audio/${track}`
}

export async function preloadAudio(tracks: number[], expectsSound: boolean) {
  upcoming = tracks
  if (listening || expectsSound) await loadUpcoming()
}

async function loadUpcoming() {
  for (const track of new Set(upcoming)) {
    if (sources.has(track) || loading.has(track)) continue
    loading.add(track)
    try {
      const response = await fetch(`/api/audio/${track}`)
      if (response.ok) keep(track, URL.createObjectURL(await response.blob()))
    } catch {
      return
    } finally {
      loading.delete(track)
    }
  }
}

function keep(track: number, source: string) {
  sources.set(track, source)
  const [oldest] = sources
  if (sources.size <= maxTracks) return
  URL.revokeObjectURL(oldest[1])
  sources.delete(oldest[0])
}
