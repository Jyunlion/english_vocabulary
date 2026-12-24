import type { WordForm } from '@/lib/book'
import { BlankCard, type BlankCardProps } from './blank-card'

const fullName: Record<string, string> = { 名: '名詞', 動: '動詞', 形: '形容詞', 副: '副詞' }

export function WordFormCard({ wordForm, ...card }: BlankCardProps & { wordForm: WordForm }) {
  const [answer] = wordForm.focus
  const options = wordForm.forms.map(({ term, partOfSpeech, meaning }) => ({ term, meaning: `${fullName[partOfSpeech] ?? partOfSpeech}，${meaning}` }))
  return (
    <BlankCard sentence={wordForm} question="空格裡要用哪一個詞性？" options={options} answer={answer} {...card}>
      <p className="text-lg">{wordForm.reason}</p>
    </BlankCard>
  )
}
