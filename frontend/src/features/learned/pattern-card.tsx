import type { Pattern } from '@/lib/book'
import { BlankCard, type BlankCardProps } from './blank-card'
import { KeyPiece } from './verdict'

type Props = BlankCardProps & { pattern: Pattern; question: string; isAskedAgain: boolean }

export function PatternCard({ pattern, question, isAskedAgain, ...card }: Props) {
  const [answer] = pattern.focus
  const options = [answer, ...pattern.wrong].map((term) => ({ term, meaning: '' }))
  return (
    <BlankCard sentence={(isAskedAgain && pattern.again) || pattern} question={question} options={options} answer={answer} gist={pattern.tip ?? `${pattern.phrase} ${pattern.meaning}`} areShort {...card}>
      <KeyPiece>
        {pattern.tip && <p className="mb-2 text-lg leading-normal">{pattern.tip}</p>}
        <p className="text-lg">
          <span lang="en" className="mr-3 font-bold">
            {pattern.phrase}
          </span>
          {pattern.meaning}
        </p>
      </KeyPiece>
    </BlankCard>
  )
}
