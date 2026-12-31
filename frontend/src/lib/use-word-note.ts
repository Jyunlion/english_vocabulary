import { useState } from 'react'
import type { Word } from '@/lib/book'
import { saveLater, waitingBody } from '@/lib/outbox'

const editedNotes = new Map<number, string>()

export function forgetEditedNotes() {
  editedNotes.clear()
}

export function useWordNote(word: Word) {
  const path = `/words/${word.id}/note`
  const [note, setNote] = useState(() => editedNotes.get(word.id) ?? waitingBody<{ text: string }>(path)?.text ?? word.note)

  function save(text: string) {
    editedNotes.set(word.id, text)
    setNote(text)
    saveLater(path, 'PUT', { text })
  }

  return [note, save] as const
}
