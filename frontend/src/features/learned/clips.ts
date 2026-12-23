import type { Clip, Word } from '@/lib/book'

export function clipsOf({ audio, examples }: Pick<Word, 'audio' | 'examples'>): Clip[] {
  if (!audio) return []
  return [audio, audio, ...examples.flatMap((example) => example.audio ?? [])]
}

export function canListen(words: Pick<Word, 'audio'>[]) {
  return words.some(({ audio }) => audio)
}
