import { Link } from 'react-router'
import { fromToday } from '@/features/book/api'
import { useSavedWords, waitingWords } from '@/features/book/saved-words'
import { practiceLeft } from './kept-practice'

export function SavedWordsLink() {
  const { data = [] } = useSavedWords()
  const waiting = waitingWords(data).length
  if (waiting === 0 || practiceLeft('saved') > 0) return null
  return (
    <p className="mt-5">
      讀文章時收的單字，
      <Link to="/practice/saved" state={fromToday} className="inline-flex min-h-11 items-center font-bold underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        練這 {waiting} 個
      </Link>
    </p>
  )
}
