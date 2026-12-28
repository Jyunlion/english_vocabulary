import { useCallback, useEffect, useRef, useState } from 'react'
import { isUnreachable } from '@/lib/api'
import { loadRecording, markListening } from '@/lib/audio-cache'
import type { Clip } from '@/lib/book'
import { recordProblem } from '@/lib/problems'
import { cutClip, joinClips, silence, type Recording } from '@/lib/recording'

const pauseSeconds = 1.2
const longestUnlockMs = 400
const longestStartMs = 2000
const unreachableText = '現在連不上網站，這段發音還沒存在這台裝置。連上後再按一次就能聽。'
const brokenText = '這段發音播不出來，請再按一次。'
const silentText = '這段發音沒有聲音，請再按一次。從主畫面打開而一直沒有聲音時，改用瀏覽器打開就能聽。'

let sharedElement: HTMLAudioElement | null = null
let unlocking: Promise<void> | null = null
let latest: symbol | null = null

export function useClipPlayer() {
  const mine = useRef<symbol | null>(null)
  const [playing, setPlaying] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const stop = useCallback(() => {
    if (mine.current && mine.current === latest) {
      sharedElement?.pause()
      latest = null
    }
    mine.current = null
    setPlaying(null)
    setLoading(false)
  }, [])

  useEffect(() => stop, [stop])

  const start = useCallback(
    async (track: number, key: string, cut: (recording: Recording) => Blob, startedByUser: boolean, onEnded?: () => void, onUnreachable?: () => void) => {
      stop()
      setFailure(null)
      const playback = Symbol(track)
      mine.current = playback
      latest = playback
      const replaced = () => mine.current !== playback || latest !== playback
      setPlaying(key)
      setLoading(true)
      if (startedByUser) {
        markListening()
        unlock(currentElement())
      }
      try {
        const recording = await loadRecording(track)
        await unlocking
        if (replaced()) return
        setLoading(false)
        const sound = cut(recording)
        const finish = () => {
          if (replaced()) return
          stop()
          onEnded?.()
        }
        if ((await playFrom(currentElement(), sound, finish)) || replaced()) return
        dropElement()
        if ((await playFrom(currentElement(), sound, finish)) || replaced()) return
        dropElement()
        stop()
        recordProblem('發音沒有聲音', '播放器沒有往前走')
        if (startedByUser) setFailure(silentText)
      } catch (error) {
        if (replaced()) return
        stop()
        if (!isUnreachable(error)) recordProblem(startedByUser ? '發音播不出來' : '發音沒有自動播放', error)
        if (isUnreachable(error) && onUnreachable) return onUnreachable()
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
    (track: number, clips: Clip[], onEnded: () => void, onUnreachable?: () => void) =>
      start(track, clipKey(track, clips[0]), (recording) => joinClips(recording, clips, pauseSeconds), true, onEnded, onUnreachable),
    [start],
  )

  return { play, playAll, stop, playing, loading, failure }
}

export type ClipPlayer = ReturnType<typeof useClipPlayer>

export function clipKey(track: number, clip: Clip) {
  return `${track}:${clip.start}`
}

function currentElement() {
  sharedElement ??= new Audio()
  return sharedElement
}

function dropElement() {
  sharedElement?.pause()
  if (sharedElement) sharedElement.onended = null
  sharedElement = null
  unlocking = null
}

async function playFrom(element: HTMLAudioElement, sound: Blob, onEnded: () => void) {
  setSource(element, sound)
  element.onended = onEnded
  const deadline = new Promise<void>((resolve) => setTimeout(resolve, longestStartMs))
  await Promise.race([element.play().then(() => deadline), deadline])
  return element.paused || element.currentTime > 0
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
