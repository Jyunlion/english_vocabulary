import { useCallback, useEffect, useRef, useState } from 'react'
import type { Clip } from '@/lib/book'

const checkInterval = 40

export function useClipPlayer() {
  const audio = useRef<HTMLAudioElement | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const [playing, setPlaying] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  const stop = useCallback(() => {
    window.clearInterval(timer.current)
    audio.current?.pause()
    audio.current = null
    setPlaying(null)
  }, [])

  useEffect(() => stop, [stop])

  const play = useCallback(
    async (track: number, clip: Clip) => {
      stop()
      setFailed(false)
      const element = new Audio(`/api/audio/${track}#t=${clip.start}`)
      audio.current = element
      setPlaying(clipKey(track, clip))
      try {
        await seek(element, clip.start)
        if (audio.current !== element) return
        await element.play()
      } catch {
        if (audio.current === element) {
          stop()
          setFailed(true)
        }
        return
      }
      if (audio.current !== element) return
      timer.current = window.setInterval(() => {
        if (element.currentTime >= clip.end || element.ended) stop()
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

function seek(element: HTMLAudioElement, time: number) {
  return new Promise<void>((resolve, reject) => {
    element.addEventListener('error', () => reject(new Error('audio failed to load')), { once: true })
    element.addEventListener(
      'loadedmetadata',
      () => {
        element.currentTime = time
        resolve()
      },
      { once: true },
    )
    element.load()
  })
}
