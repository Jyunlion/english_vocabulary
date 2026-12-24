import type { Word } from '@/lib/book'

const labels = { common: '常見字', rare: '少見字' }

export function WordFrequency({ word: { frequency } }: { word: Pick<Word, 'frequency'> }) {
  if (!frequency) return null
  return <p className="ml-auto shrink-0 text-muted-foreground">{labels[frequency]}</p>
}
