import { useState } from 'react'
import { Pencil, Trash2, Undo2 } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { useDoubleTapGuard } from '@/lib/use-double-tap'
import { cn } from '@/lib/utils'
import type { Reading, ReadingTitle } from './api'
import { keepAfterAll, markDeleted, useDeletedArticles } from './article-deletion'

const toolClass = '-ml-3 h-11 text-base text-muted-foreground'

export function DeletedArticle({ article: { id, title }, isFocused = false, className }: { article: Pick<ReadingTitle, 'id' | 'title'>; isFocused?: boolean; className?: string }) {
  const unlessDoubleTap = useDoubleTapGuard(id)
  return (
    <div className={cn('flex items-center gap-3 text-muted-foreground', className)}>
      <Trash2 aria-hidden className="size-5 shrink-0 p-0.5" />
      <p className="min-w-0 flex-1 truncate">
        <span className="sr-only">已刪除 </span>
        <span lang="en" className="line-through">
          {title}
        </span>
      </p>
      <Button autoFocus={isFocused} variant="outline" className="h-11 text-base text-foreground" onClick={unlessDoubleTap(() => keepAfterAll(id))}>
        <Undo2 aria-hidden className="size-5" />
        復原
      </Button>
    </div>
  )
}

export function OwnArticleTools({ article }: { article: Reading }) {
  const { id } = article
  const [isJustDeleted, setIsJustDeleted] = useState(false)
  const isDeleted = useDeletedArticles().has(id)
  const unlessDoubleTap = useDoubleTapGuard(isDeleted)
  if (isDeleted) return <DeletedArticle article={article} isFocused={isJustDeleted} className="mt-6 max-w-[36rem]" />

  function remove() {
    setIsJustDeleted(true)
    markDeleted(article)
  }

  return (
    <div className="mt-6 flex flex-wrap items-start gap-x-6">
      <Button asChild variant="ghost" className={toolClass}>
        <Link to={`/readings/${id}/edit`}>
          <Pencil aria-hidden />
          修改這篇
        </Link>
      </Button>
      <Button variant="ghost" className={toolClass} onClick={unlessDoubleTap(remove)}>
        <Trash2 aria-hidden />
        刪除這篇
      </Button>
    </div>
  )
}
