import { useEffect, useState } from 'react'
import { Lock } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { BackLink } from '@/components/back-link'
import { IconLine } from '@/components/icon-line'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { ArticleForm } from './article-form'
import { keepArticleDraft, keptArticleDraft, takeSharedArticle, withShared } from './article-draft'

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

  return (
    <>
      <BackLink to="/book" label="全書" />
      <h1 className="text-3xl font-bold">貼上英文文章</h1>
      <IconLine Icon={Lock} className="mt-1.5 text-muted-foreground">只有登入的你看得到</IconLine>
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
      <ArticleForm
        draft={{ title, text }}
        onChange={setDraft}
        label="存起來讀"
        saving={add}
        unreachable="現在連不上網站，文章還沒存上去。內容幫你留在這台裝置，連上後再按一次。"
      />
    </>
  )
}
