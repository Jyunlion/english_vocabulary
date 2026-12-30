import { useRef, type ChangeEvent, type FormEvent } from 'react'
import { ClipboardPaste } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { isUnreachable } from '@/lib/api'
import { cn } from '@/lib/utils'
import { withPasted, type ArticleDraft } from './article-draft'

const maxTitleLength = 200
const maxTextLength = 50_000

type Saving = { mutate: () => void; isPending: boolean; error: Error | null }
type Props = { draft: ArticleDraft; onChange: (draft: ArticleDraft) => void; label: string; saving: Saving; unreachable: string }

const sheetText = 'col-start-1 row-start-1 w-full px-4 py-4 text-lg leading-relaxed'

export function ArticleForm({ draft, onChange, label, saving, unreachable }: Props) {
  const { title, text } = draft
  const field = useRef<HTMLTextAreaElement>(null)
  const saveButton = useRef<HTMLButtonElement>(null)
  const isTooLong = text.length > maxTextLength
  const isEmpty = text.trim() === ''

  function submit(event: FormEvent) {
    event.preventDefault()
    saving.mutate()
  }

  async function paste() {
    const copied = await navigator.clipboard.readText().catch(() => '')
    if (copied.trim() === '') return field.current?.focus()
    onChange(withPasted(draft, copied))
    saveButton.current?.focus({ preventScroll: true })
  }

  function write(event: ChangeEvent<HTMLTextAreaElement>) {
    const isPasted = text === '' && (event.nativeEvent as InputEvent).inputType === 'insertFromPaste'
    onChange(isPasted ? withPasted(draft, event.target.value) : { title, text: event.target.value })
  }

  return (
    <form className="mt-5 lg:grid lg:grid-cols-[minmax(0,1fr)_14rem] lg:items-start lg:gap-x-10" onSubmit={submit}>
      <div className="border">
        <input
          aria-label="標題（可以不填）"
          placeholder="標題（可以不填）"
          maxLength={maxTitleLength}
          autoComplete="off"
          className={cn('block h-14 w-full border-b bg-transparent px-4 outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50', title === '' ? 'text-base' : 'text-xl font-bold')}
          value={title}
          onChange={(event) => onChange({ title: event.target.value, text })}
        />
        {text === '' && canPaste() && (
          <Button type="button" className="mx-4 mt-4 h-14 w-[calc(100%-2rem)] text-lg sm:w-56" onClick={() => void paste()}>
            <ClipboardPaste aria-hidden className="size-5" />
            貼上
          </Button>
        )}
        <div className="grid">
          <div aria-hidden className={cn(sheetText, 'invisible min-h-40 whitespace-pre-wrap wrap-anywhere')}>
            {text}
            {'\n\n'}
          </div>
          <textarea
            ref={field}
            aria-label="內文"
            placeholder={canPaste() ? '或在這裡輸入' : '在這裡貼上或輸入'}
            required
            lang="en"
            className={cn(sheetText, 'block resize-none overflow-hidden bg-transparent wrap-anywhere outline-none placeholder:text-base placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50')}
            value={text}
            onChange={write}
          />
        </div>
      </div>
      <div className="sticky bottom-(--bottom-nav,0px) z-10 bg-background pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:top-8 lg:bottom-auto lg:pt-0">
        {isTooLong && (
          <p role="alert" className="mb-2 text-destructive">
            文章太長，請分成幾篇，每篇 {maxTextLength.toLocaleString()} 個字元以內。
          </p>
        )}
        {saving.error && (
          <p role="alert" className="mb-2 text-destructive">
            {isUnreachable(saving.error) ? unreachable : saving.error.message}
          </p>
        )}
        <Button ref={saveButton} type="submit" variant={isEmpty ? 'outline' : 'default'} className="h-14 w-full text-lg sm:w-56" disabled={saving.isPending || isTooLong}>
          {saving.isPending ? '正在存' : label}
        </Button>
      </div>
    </form>
  )
}

function canPaste() {
  return typeof navigator.clipboard?.readText === 'function'
}
