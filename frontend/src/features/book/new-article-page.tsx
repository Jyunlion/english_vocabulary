import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api, isUnreachable } from '@/lib/api'
import { keepArticleDraft, keptArticleDraft, takeSharedArticle, withShared } from './article-draft'

const maxTitleLength = 200
const maxTextLength = 50_000

export function NewArticlePage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [unsaved] = useState(keptArticleDraft)
  const [{ title, text }, setDraft] = useState(unsaved ?? { title: '', text: '' })
  const [shared, setShared] = useState<'text' | 'link' | null>(null)
  const isRestored = unsaved !== null && (title !== '' || text !== '')
  const add = useMutation({
    mutationFn: () => api<{ id: number }>('/readings', 'POST', { title, text }),
    onSuccess: ({ id }) => {
      keepArticleDraft({ title: '', text: '' })
      void queryClient.invalidateQueries({ queryKey: ['readings'] })
      void navigate(`/readings/${id}`, { replace: true })
    },
  })

  useEffect(() => {
    if (!add.isSuccess) keepArticleDraft({ title, text })
  }, [title, text, add.isSuccess])

  useEffect(() => {
    void takeSharedArticle().then((article) => {
      if (!article) return
      setDraft((draft) => withShared(draft, article))
      setShared(article.text === '' ? 'link' : 'text')
    }, () => undefined)
  }, [])

  function clear() {
    setDraft({ title: '', text: '' })
    setShared(null)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    add.mutate()
  }

  return (
    <>
      <Link to="/book" className="mb-4 -ml-1 inline-flex h-11 items-center gap-1 hover:underline">
        <ChevronLeft className="size-5" />
        全書
      </Link>
      <h1 className="text-3xl font-bold">貼上英文文章</h1>
      <p className="mt-3">網站會標出書裡有的單字，點了就能查。文章只存在這個網站，登入才看得到。</p>
      {shared && (
        <p role="status" className="mt-5 border-l-4 border-foreground pl-4">
          {shared === 'text' ? '分享過來的文字已經放進內文，檢查一下再存。' : '分享過來的只有網址，沒有文章內容。請回到原本的網頁，選取文字後再分享。'}
        </p>
      )}
      {isRestored && (
        <p role="status" className="mt-5 flex flex-wrap items-center gap-x-3 border-l-4 border-foreground pl-4">
          上次還沒存的內容幫你留著。
          <Button type="button" variant="outline" className="h-11 text-base" onClick={clear}>
            全部清掉
          </Button>
        </p>
      )}
      <form className="mt-7 space-y-6" onSubmit={submit}>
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
            onChange={(event) => setDraft({ title: event.target.value, text })}
          />
        </div>
        <div>
          <Label htmlFor="article-text" className="mb-2 text-base">
            內文
          </Label>
          <textarea
            id="article-text"
            required
            rows={12}
            lang="en"
            className="w-full rounded-md border bg-background px-3 py-3 text-base leading-relaxed outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            value={text}
            onChange={(event) => setDraft({ title, text: event.target.value })}
          />
          {text.length > maxTextLength && (
            <p role="alert" className="mt-2 text-destructive">
              文章太長，請分成幾篇，每篇 {maxTextLength.toLocaleString()} 個字元以內。
            </p>
          )}
        </div>
        <Button type="submit" className="h-14 w-full text-lg sm:w-56" disabled={add.isPending || text.length > maxTextLength}>
          {add.isPending ? '正在存' : '存起來讀'}
        </Button>
        {add.error && (
          <p role="alert" className="text-destructive">
            {isUnreachable(add.error) ? '現在連不上，還沒存到網站。內容幫你留在這台裝置，連上後再按一次。' : add.error.message}
          </p>
        )}
      </form>
    </>
  )
}
