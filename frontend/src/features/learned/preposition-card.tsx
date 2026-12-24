import type { Pattern } from '@/lib/book'
import { BlankCard, type BlankCardProps } from './blank-card'

export function PrepositionCard({ pattern, isAskedAgain, ...card }: BlankCardProps & { pattern: Pattern; isAskedAgain: boolean }) {
  const [answer] = pattern.focus
  const options = [answer, ...pattern.wrong].map((term) => ({ term, meaning: '' }))
  return (
    <BlankCard sentence={(isAskedAgain && pattern.again) || pattern} question="空格裡是哪一個介系詞？" options={options} answer={answer} areShort {...card}>
      <p className="text-lg">
        <span lang="en" className="mr-3 font-bold">
          {pattern.phrase}
        </span>
        {pattern.meaning}
      </p>
    </BlankCard>
  )
}
