import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useSavedWords, useSaveWord } from '@/features/book/saved-words'

type SaveWordProps = { term: string; focus: string; meaning: string | null; sentence: string }

const longestMeaning = 200

export function SaveWord({ term, focus, meaning, sentence }: SaveWordProps) {
  const { data: words } = useSavedWords()
  const { save, remove } = useSaveWord()
  const [own, setOwn] = useState('')
  if (!words) return null
  if (words.some((word) => word.term === term)) {
    return (
      <p role="status" className="flex flex-wrap items-center gap-x-3 pb-2">
        收好了，在「學過的單字」可以練。
        <Button variant="ghost" className="-ml-4 h-11 text-base text-muted-foreground" onClick={() => remove(term)}>
          不收了
        </Button>
      </p>
    )
  }
  if (meaning) {
    return (
      <Button variant="outline" className="mb-2 h-12 text-base" onClick={() => save(term, meaning, sentence, focus)}>
        收起來練
      </Button>
    )
  }
  return (
    <form
      className="flex flex-wrap items-end gap-3 pb-3"
      onSubmit={(event) => {
        event.preventDefault()
        if (own.trim()) save(term, own.trim(), sentence, focus)
      }}
    >
      <div className="min-w-0 flex-1">
        <Label htmlFor="own-meaning" className="mb-1 text-base font-normal">
          自己寫意思，就能收起來練
        </Label>
        <Input id="own-meaning" className="h-12 text-base" maxLength={longestMeaning} value={own} onChange={(event) => setOwn(event.target.value)} />
      </div>
      <Button type="submit" variant="outline" className="h-12 text-base" disabled={!own.trim()}>
        收起來
      </Button>
    </form>
  )
}
