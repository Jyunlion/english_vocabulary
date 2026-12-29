import { useState, type ReactNode } from 'react'
import { Pencil, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useSavedWords, useSaveWord } from '@/features/book/saved-words'

export type WordToSave = { term: string; focus: string; meaning: string | null; sentence: string }

type SaveWordProps = WordToSave & { children?: ReactNode }

const longestMeaning = 200

export function SaveWord({ term, focus, meaning, sentence, children }: SaveWordProps) {
  const { data: words } = useSavedWords()
  const { save, remove } = useSaveWord()
  const [own, setOwn] = useState('')
  const [isWriting, setIsWriting] = useState(false)
  if (!words) return null
  if (words.some((word) => word.term === term)) {
    return (
      <p role="status" className="flex flex-wrap items-center gap-x-3 pb-2">
        已加入，在「學過的單字」可以練。
        <Button variant="ghost" className="-ml-3 h-11 text-base text-muted-foreground" onClick={() => remove(term)}>
          <X aria-hidden />
          拿掉
        </Button>
      </p>
    )
  }
  if (children) return children
  if (meaning) {
    return (
      <Button variant="outline" className="mb-2 h-12 text-base" onClick={() => save(term, meaning, sentence, focus)}>
        加入練習
      </Button>
    )
  }
  if (!isWriting) {
    return (
      <Button variant="ghost" className="-ml-3 mb-2 h-11 text-base text-muted-foreground" onClick={() => setIsWriting(true)}>
        <Pencil aria-hidden />
        自己寫意思，加入練習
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
          這個字的意思
        </Label>
        <Input id="own-meaning" autoFocus className="h-12 text-base" maxLength={longestMeaning} value={own} onChange={(event) => setOwn(event.target.value)} />
      </div>
      <Button type="submit" variant="outline" className="h-12 text-base" disabled={!own.trim()}>
        加入練習
      </Button>
    </form>
  )
}
