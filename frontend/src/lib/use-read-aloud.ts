import { useCallback, useEffect, useRef, useState } from 'react'
import { recordProblem } from '@/lib/problems'
import { useScreenAwake } from '@/lib/use-screen-awake'

export const readingRate = 0.9
export const slowRate = 0.7

export const canReadAloud = 'speechSynthesis' in window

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
    const queue = paragraphs.slice(first, last + 1).flatMap((paragraph, offset) =>
      sentences(paragraph).map((sentence) => {
        const utterance = new SpeechSynthesisUtterance(sentence)
        utterance.lang = 'en-US'
        utterance.rate = rate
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
      }),
    )
    latest.current = queue
    for (const utterance of queue) speechSynthesis.speak(utterance)
  }

  return { read, stop, reading, failed }
}

export function sentences(paragraph: string) {
  return paragraph.match(/(?:\b(?:Mr|Mrs|Dr|P\.S)\.|.)+?(?:[.!?]+[”’)]*(?=\s+[“‘(]?[A-Z])|$)/gs)?.map((sentence) => sentence.trim()) ?? []
}
