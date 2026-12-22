import { useState } from 'react'
import type { Word } from '@/lib/book'
import { saveLater } from '@/lib/outbox'

const editedNotes = new Map<number, string>()

export function useWordNote(word: Word) {
  const [note, setNote] = useState(editedNotes.get(word.id) ?? word.note)

  function save(text: string) {
    editedNotes.set(word.id, text)
    setNote(text)
    saveLater(`/words/${word.id}/note`, 'PUT', { text })
  }

  return [note, save] as const
}
