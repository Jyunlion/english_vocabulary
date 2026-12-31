import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router'
import { BackLink } from '@/components/back-link'
import { QueryState } from '@/components/query-state'
import { forgetCloze } from '@/features/learned/cloze'
import { api } from '@/lib/api'
import { useArticleToEdit, type Reading } from './api'
import { keepAfterAll } from './article-deletion'
import { ArticleForm } from './article-form'
import { replaceReadingCopy } from './offline-copy'

export function EditArticlePage() {
  const { readingId = '' } = useParams()
  const reading = useArticleToEdit(readingId)
  return (
    <>
      <BackLink to={`/readings/${readingId}`} label="回到文章" />
      <h1 className="text-3xl font-bold">修改文章</h1>
      <QueryState query={reading}>{(data) => <Editor key={data.id} reading={data} />}</QueryState>
    </>
  )
}

function Editor({ reading: { id, title, paragraphs } }: { reading: Reading }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState({ title, text: paragraphs.map(({ text }) => text).join('\n\n') })
  const save = useMutation({
    mutationFn: () => api(`/readings/${id}`, 'PUT', draft),
    onSuccess: async () => {
      forgetCloze(id)
      keepAfterAll(id)
      await replaceReadingCopy(id).catch(() => undefined)
      queryClient.removeQueries({ queryKey: ['readings', String(id)] })
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['readings'] }), queryClient.invalidateQueries({ queryKey: ['sections'] })])
      await navigate(`/readings/${id}`, { replace: true })
    },
  })
  return <ArticleForm draft={draft} onChange={setDraft} label="存起來" saving={save} unreachable="現在連不上網站，還沒改成。先不要離開這一頁，連上後再按一次。" />
}
