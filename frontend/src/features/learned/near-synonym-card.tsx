import type { NearSynonym } from '@/lib/book'
import { BlankCard, type BlankCardProps } from './blank-card'

export function NearSynonymCard({ headword, nearSynonym, isAskedAgain, ...card }: BlankCardProps & { isAskedAgain: boolean; nearSynonym: NearSynonym }) {
  const options = [{ headword, ...nearSynonym }, ...nearSynonym.others].map(({ headword: term, difference }) => ({ term, meaning: difference }))
  return <BlankCard sentence={(isAskedAgain && nearSynonym.again) || nearSynonym} question="意思相近，哪一個才對？" options={options} answer={headword} headword={headword} {...card} />
}
