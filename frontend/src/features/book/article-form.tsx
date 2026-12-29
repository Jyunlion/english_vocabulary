import type { FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { isUnreachable } from '@/lib/api'
import type { ArticleDraft } from './article-draft'

const maxTitleLength = 200
const maxTextLength = 50_000

type Saving = { mutate: () => void; isPending: boolean; error: Error | null }
type Props = { draft: ArticleDraft; onChange: (draft: ArticleDraft) => void; label: string; saving: Saving; unreachable: string }

export function ArticleForm({ draft: { title, text }, onChange, label, saving, unreachable }: Props) {
  function submit(event: FormEvent) {
    event.preventDefault()
    saving.mutate()
  }

  return (
    <form className="mt-5 space-y-4 lg:grid lg:grid-cols-[minmax(0,1.7fr)_minmax(15rem,1fr)] lg:gap-x-10 lg:space-y-0 xl:gap-x-14" onSubmit={submit}>
      <div>
        <Label htmlFor="article-text" className="mb-2 text-base">
          內文
        </Label>
        <textarea
          id="article-text"
          required
          lang="en"
          className="block h-[max(10rem,calc(100dvh-28rem))] lg:h-[max(16rem,calc(100dvh-18rem))] w-full resize-y rounded-md border bg-background px-3 py-3 text-base leading-relaxed outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          value={text}
          onChange={(event) => onChange({ title, text: event.target.value })}
        />
        {text.length > maxTextLength && (
          <p role="alert" className="mt-2 text-destructive">
            文章太長，請分成幾篇，每篇 {maxTextLength.toLocaleString()} 個字元以內。
          </p>
        )}
      </div>
      <div className="space-y-4">
        <div>
          <Label htmlFor="article-title" className="mb-2 text-base">
            標題（可以不填）
          </Label>
          <Input
            id="article-title"
            maxLength={maxTitleLength}
            autoComplete="off"
            className="h-12 text-base md:text-base"
            value={title}
            onChange={(event) => onChange({ title: event.target.value, text })}
          />
        </div>
        <Button type="submit" className="h-14 w-full text-lg sm:w-56" disabled={saving.isPending || text.length > maxTextLength}>
          {saving.isPending ? '正在存' : label}
        </Button>
        {saving.error && (
          <p role="alert" className="text-destructive">
            {isUnreachable(saving.error) ? unreachable : saving.error.message}
          </p>
        )}
      </div>
    </form>
  )
}
