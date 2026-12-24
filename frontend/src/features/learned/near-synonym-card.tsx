import type { NearSynonym } from '@/lib/book'
import { BlankCard, type BlankCardProps } from './blank-card'

export function NearSynonymCard({ headword, nearSynonym, ...card }: BlankCardProps & { headword: string; nearSynonym: NearSynonym }) {
  const options = [{ headword, ...nearSynonym }, ...nearSynonym.others].map(({ headword: term, difference }) => ({ term, meaning: difference }))
  return <BlankCard sentence={nearSynonym} question="意思相近，哪一個才對？" options={options} answer={headword} {...card} />
}
