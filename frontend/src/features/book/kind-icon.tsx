import { BookOpen, Files, FileText, Mail, MessagesSquare, Pin, type LucideIcon } from 'lucide-react'
import type { ReadingTitle } from './api'
import { kindOf, type Kind } from './genre'

const icons: Record<Kind, LucideIcon> = { story: BookOpen, dialogue: MessagesSquare, letter: Mail, notice: Pin, document: FileText, several: Files }

export function KindIcon({ reading }: { reading: Pick<ReadingTitle, 'translation'> }) {
  const Icon = icons[kindOf(reading)]
  return <Icon aria-hidden className="size-5 shrink-0" />
}
