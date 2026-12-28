import { useCallback, useEffect, useRef, useState } from 'react'
import { recordProblem } from '@/lib/problems'
import { useScreenAwake } from '@/lib/use-screen-awake'

export const readingRate = 0.9
export const slowRate = 0.7

const usualPitch = 1
const slowKey = 'reads-slowly'
const pitches = [1.25, 0.75, 1]
const speakerName = /^([A-Z][A-Za-z.’ ]{0,24}): /

export const canReadAloud = 'speechSynthesis' in window

export function readsSlowly() {
  try {
    return localStorage.getItem(slowKey) === 'on'
  } catch {
    return false
  }
}

export function setReadsSlowly(isSlow: boolean) {
  try {
    localStorage.setItem(slowKey, isSlow ? 'on' : 'off')
  } catch {
    return
  }
}

export function useReadAloud() {
  const latest = useRef<SpeechSynthesisUtterance[]>([])
  const [reading, setReading] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)
  useScreenAwake(reading !== null)

  const stop = useCallback(() => {
    latest.current = []
    setReading(null)
    if (canReadAloud) speechSynthesis.cancel()
  }, [])

  useEffect(() => stop, [stop])

  function read(paragraphs: string[], first: number, last = first, rate = readingRate) {
    stop()
    setFailed(false)
    setReading(first)
    const speakers = speakersOf(paragraphs)
    const queue = paragraphs.slice(first, last + 1).flatMap((paragraph, offset) => {
      const { speaker, words } = lineOf(paragraph, speakers)
      return sentences(words).map((sentence) => {
        const utterance = new SpeechSynthesisUtterance(sentence)
        utterance.lang = 'en-US'
        utterance.rate = rate
        utterance.pitch = speaker < 0 ? usualPitch : pitches[speaker % pitches.length]
        utterance.onstart = () => {
          if (latest.current === queue) setReading(first + offset)
        }
        utterance.onend = () => {
          if (latest.current === queue && utterance === queue.at(-1)) stop()
        }
        utterance.onerror = ({ error }) => {
          if (latest.current !== queue) return
          stop()
          recordProblem('短文念不出來', error)
          setFailed(true)
        }
        return utterance
      })
    })
    latest.current = queue
    for (const utterance of queue) speechSynthesis.speak(utterance)
  }

  return { read, stop, reading, failed }
}

export function sentences(paragraph: string) {
  return paragraph.match(/(?:\b(?:Mr|Mrs|Ms|Dr|St|P\.S|[A-HJ-Z])\.|.)+?(?:[.!?]+[”’)]*(?=\s+[“‘(]?[A-Z])|$)/gs)?.map((sentence) => sentence.trim()) ?? []
}

export function speakersOf(paragraphs: string[]) {
  const names = paragraphs.map((paragraph) => speakerName.exec(paragraph)?.[1])
  return [...new Set(names.filter((name, index) => name !== undefined && names.indexOf(name) !== index))] as string[]
}

export function lineOf(paragraph: string, speakers: string[]) {
  const name = speakerName.exec(paragraph)?.[1]
  const speaker = name === undefined ? -1 : speakers.indexOf(name)
  return { speaker, words: speaker < 0 ? paragraph : paragraph.replace(speakerName, '') }
}
