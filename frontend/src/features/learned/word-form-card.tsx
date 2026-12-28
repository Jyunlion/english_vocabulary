import type { WordForm } from '@/lib/book'
import { BlankCard, type BlankCardProps } from './blank-card'

const fullName: Record<string, string> = { 名: '名詞', 動: '動詞', 形: '形容詞', 副: '副詞' }

export function WordFormCard({ wordForm, isAskedAgain, ...card }: BlankCardProps & { wordForm: WordForm; isAskedAgain: boolean }) {
  const question = (isAskedAgain && wordForm.again) || wordForm
  const [answer] = question.focus
  const options = wordForm.forms.map(({ term, partOfSpeech, meaning }) => ({ term, meaning: `${fullName[partOfSpeech] ?? partOfSpeech}，${meaning}` }))
  return (
    <BlankCard sentence={question} question="空格裡要填哪一種變化？" options={options} answer={answer} {...card}>
      <p className="text-lg">{question.reason}</p>
    </BlankCard>
  )
}
