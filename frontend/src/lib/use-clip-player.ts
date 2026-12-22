import { useCallback, useEffect, useRef, useState } from 'react'
import type { Clip } from '@/lib/book'

const checkInterval = 40

type Playback = { timer?: number }

let sharedElement: HTMLAudioElement | null = null
let latest: Playback | null = null

export function useClipPlayer() {
  const mine = useRef<Playback | null>(null)
  const [playing, setPlaying] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  const stop = useCallback(() => {
    if (mine.current) {
      window.clearInterval(mine.current.timer)
      if (mine.current === latest) {
        sharedElement?.pause()
        latest = null
      }
    }
    mine.current = null
    setPlaying(null)
  }, [])

  useEffect(() => stop, [stop])

  const play = useCallback(
    async (track: number, clip: Clip, startedByUser = true) => {
      stop()
      setFailed(false)
      const playback: Playback = {}
      mine.current = playback
      latest = playback
      sharedElement ??= new Audio()
      const element = sharedElement
      const replaced = () => mine.current !== playback || latest !== playback
      setPlaying(clipKey(track, clip))
      try {
        await load(element, `/api/audio/${track}#t=${clip.start}`)
        if (replaced()) return
        element.currentTime = clip.start
        await element.play()
      } catch (error) {
        if (replaced()) return
        stop()
        const blockedByBrowser = error instanceof DOMException && error.name === 'NotAllowedError'
        if (startedByUser || !blockedByBrowser) setFailed(true)
        return
      }
      if (replaced()) return
      playback.timer = window.setInterval(() => {
        if (replaced() || element.currentTime >= clip.end || element.ended) stop()
      }, checkInterval)
    },
    [stop],
  )

  return { play, stop, playing, failed }
}

export type ClipPlayer = ReturnType<typeof useClipPlayer>

export function clipKey(track: number, clip: Clip) {
  return `${track}:${clip.start}`
}

function load(element: HTMLAudioElement, source: string) {
  return new Promise<void>((resolve, reject) => {
    const listeners = new AbortController()
    const { signal } = listeners
    const settle = (finish: () => void) => () => {
      listeners.abort()
      finish()
    }
    element.src = source
    element.addEventListener('error', settle(() => reject(new Error('audio failed to load'))), { signal })
    element.addEventListener('loadedmetadata', settle(resolve), { signal })
  })
}
