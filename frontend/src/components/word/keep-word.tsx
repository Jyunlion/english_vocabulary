import { Button } from '@/components/ui/button'
import { useBookWord } from '@/features/book/use-book-word'
import { WordParts } from './word-parts'
import { SaveWord, type WordToSave } from './save-word'

type Props = WordToSave & { onBookWord?: (headword: string) => void }

export function KeepWord({ onBookWord, ...word }: Props) {
  const { bookWord, isLooking } = useBookWord(word.focus)
  if (isLooking) return null
  return (
    <SaveWord {...word}>
      {bookWord && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pb-3">
          <div className="w-full empty:hidden">
            <WordParts parts={bookWord.parts} headword={bookWord.headword} origin={bookWord.origin} foldsStory />
          </div>
          <p>{bookWord.status === 'new' ? `書本第 ${bookWord.page} 頁會學到這個單字。` : '這是書裡的單字，你學過了。'}</p>
          {onBookWord && (
            <Button variant="outline" className="h-12 text-base" onClick={() => onBookWord(bookWord.headword)}>
              看完整說明
            </Button>
          )}
        </div>
      )}
    </SaveWord>
  )
}
