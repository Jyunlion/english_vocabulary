import { useCallback, useEffect, useRef, useState } from 'react'
import { loadRecording, markListening } from '@/lib/audio-cache'
import type { Clip } from '@/lib/book'
import { cutClip, silence } from '@/lib/recording'

let sharedElement: HTMLAudioElement | null = null
let isUnlocked = false
let latest: symbol | null = null

export function useClipPlayer() {
  const mine = useRef<symbol | null>(null)
  const [playing, setPlaying] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  const stop = useCallback(() => {
    if (mine.current && mine.current === latest) {
      sharedElement?.pause()
      latest = null
    }
    mine.current = null
    setPlaying(null)
  }, [])

  useEffect(() => stop, [stop])

  const play = useCallback(
    async (track: number, clip: Clip, startedByUser = true) => {
      stop()
      setFailed(false)
      const playback = Symbol(track)
      mine.current = playback
      latest = playback
      sharedElement ??= new Audio()
      const element = sharedElement
      const replaced = () => mine.current !== playback || latest !== playback
      setPlaying(clipKey(track, clip))
      if (startedByUser) {
        markListening()
        unlock(element)
      }
      try {
        const recording = await loadRecording(track)
        if (replaced()) return
        setSource(element, cutClip(recording, clip))
        element.onended = () => {
          if (!replaced()) stop()
        }
        await element.play()
      } catch {
        if (replaced()) return
        stop()
        setFailed(startedByUser)
      }
    },
    [stop],
  )

  return { play, stop, playing, failed }
}

export type ClipPlayer = ReturnType<typeof useClipPlayer>

export function clipKey(track: number, clip: Clip) {
  return `${track}:${clip.start}`
}

function unlock(element: HTMLAudioElement) {
  if (isUnlocked) return
  isUnlocked = true
  setSource(element, silence())
  element.play().catch(() => undefined)
}

function setSource(element: HTMLAudioElement, content: Blob) {
  const previous = element.src
  element.src = URL.createObjectURL(content)
  if (previous) URL.revokeObjectURL(previous)
}
