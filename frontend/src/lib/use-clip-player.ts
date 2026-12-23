import { useCallback, useEffect, useRef, useState } from 'react'
import { isUnreachable } from '@/lib/api'
import { loadRecording, markListening } from '@/lib/audio-cache'
import type { Clip } from '@/lib/book'
import { recordProblem } from '@/lib/problems'
import { cutClip, joinClips, silence, type Recording } from '@/lib/recording'

const pauseSeconds = 1.2
const longestUnlockMs = 400
const unreachableText = '現在連不上，這段發音還沒存在這台裝置。連上後再按一次就能聽。'
const brokenText = '這段發音播不出來，請再按一次。'

let sharedElement: HTMLAudioElement | null = null
let unlocking: Promise<void> | null = null
let latest: symbol | null = null

export function useClipPlayer() {
  const mine = useRef<symbol | null>(null)
  const [playing, setPlaying] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)

  const stop = useCallback(() => {
    if (mine.current && mine.current === latest) {
      sharedElement?.pause()
      latest = null
    }
    mine.current = null
    setPlaying(null)
  }, [])

  useEffect(() => stop, [stop])

  const start = useCallback(
    async (track: number, key: string, cut: (recording: Recording) => Blob, startedByUser: boolean, onEnded?: () => void) => {
      stop()
      setFailure(null)
      const playback = Symbol(track)
      mine.current = playback
      latest = playback
      sharedElement ??= new Audio()
      const element = sharedElement
      const replaced = () => mine.current !== playback || latest !== playback
      setPlaying(key)
      if (startedByUser) {
        markListening()
        unlock(element)
      }
      try {
        const recording = await loadRecording(track)
        await unlocking
        if (replaced()) return
        setSource(element, cut(recording))
        element.onended = () => {
          if (replaced()) return
          stop()
          onEnded?.()
        }
        await element.play()
      } catch (error) {
        if (replaced()) return
        stop()
        if (!isUnreachable(error)) recordProblem(startedByUser ? '發音播不出來' : '發音沒有自動播放', error)
        if (startedByUser) setFailure(isUnreachable(error) ? unreachableText : brokenText)
      }
    },
    [stop],
  )

  const play = useCallback(
    (track: number, clip: Clip, startedByUser = true) => start(track, clipKey(track, clip), (recording) => cutClip(recording, clip), startedByUser),
    [start],
  )

  const playAll = useCallback(
    (track: number, clips: Clip[], onEnded: () => void) =>
      start(track, clipKey(track, clips[0]), (recording) => joinClips(recording, clips, pauseSeconds), true, onEnded),
    [start],
  )

  return { play, playAll, stop, playing, failure }
}

export type ClipPlayer = ReturnType<typeof useClipPlayer>

export function clipKey(track: number, clip: Clip) {
  return `${track}:${clip.start}`
}

function unlock(element: HTMLAudioElement) {
  unlocking ??= new Promise((resolve) => {
    element.addEventListener('ended', () => resolve(), { once: true })
    setTimeout(resolve, longestUnlockMs)
    setSource(element, silence())
    element.play().catch(() => resolve())
  })
}

function setSource(element: HTMLAudioElement, content: Blob) {
  const previous = element.src
  element.src = URL.createObjectURL(content)
  if (previous) URL.revokeObjectURL(previous)
}
