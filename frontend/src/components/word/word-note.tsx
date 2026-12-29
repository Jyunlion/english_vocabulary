import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const maxNoteLength = 500

function showWholeForm(form: HTMLFormElement | null) {
  form?.scrollIntoView({ block: 'center' })
}

export function WordNote({ note, isUrged = false, onSave }: { note: string; isUrged?: boolean; onSave: (text: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const saveUnsaved = useRef(() => {})

  useEffect(() => {
    saveUnsaved.current = () => {
      const unsaved = draft?.trim()
      if (unsaved && unsaved !== note) onSave(unsaved)
    }
  })

  useEffect(() => {
    const save = () => saveUnsaved.current()
    window.addEventListener('pagehide', save)
    return () => {
      window.removeEventListener('pagehide', save)
      save()
    }
  }, [])

  function submit(event: FormEvent) {
    event.preventDefault()
    onSave((draft ?? '').trim())
    setDraft(null)
  }

  if (draft !== null) {
    return (
      <form ref={showWholeForm} className="w-full space-y-3" onSubmit={submit}>
        <textarea
          autoFocus
          aria-label="我的記法"
          rows={3}
          maxLength={maxNoteLength}
          placeholder="聯想的畫面、諧音、在哪裡看過"
          className="w-full rounded-md border bg-background px-3 py-3 text-base leading-relaxed outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" className="h-11 text-base">
            存起來
          </Button>
          <Button type="button" variant="outline" className="h-11 text-base" onClick={() => setDraft(null)}>
            取消
          </Button>
        </div>
      </form>
    )
  }
  if (note === '') {
    return (
      <Button variant={isUrged ? 'outline' : 'ghost'} className={cn('h-11 text-base', !isUrged && '-ml-3 text-muted-foreground')} onClick={() => setDraft('')}>
        <Pencil aria-hidden className="size-4" />
        {isUrged ? '換個方法記' : '寫自己的記法'}
      </Button>
    )
  }
  return (
    <section aria-label="我的記法" className="flex items-start gap-1 border-l-4 border-foreground pl-4">
      <p className="min-w-0 flex-1 py-1 text-lg leading-relaxed break-words whitespace-pre-line">{note}</p>
      <Button variant="ghost" size="icon" className="size-11 shrink-0" aria-label="修改我的記法" onClick={() => setDraft(note)}>
        <Pencil className="size-5" />
      </Button>
    </section>
  )
}
