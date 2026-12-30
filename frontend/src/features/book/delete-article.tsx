import { useState } from 'react'
import { Pencil, Trash2, Undo2 } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { useDoubleTapGuard } from '@/lib/use-double-tap'
import { deletedArticle, keepAfterAll, markDeleted } from './article-deletion'

const toolClass = '-ml-3 h-11 text-base text-muted-foreground'

export function OwnArticleTools({ id, title }: { id: number; title: string }) {
  const [isDeleted, setDeleted] = useState(() => deletedArticle() === id)
  const unlessDoubleTap = useDoubleTapGuard(isDeleted)

  function remove() {
    markDeleted(id)
    setDeleted(true)
  }

  function undo() {
    keepAfterAll()
    setDeleted(false)
  }

  if (isDeleted) {
    return (
      <div className="mt-6 flex max-w-[36rem] items-center gap-3 text-muted-foreground">
        <Trash2 aria-hidden className="size-4 shrink-0" />
        <p className="min-w-0 flex-1 truncate">
          已刪除{' '}
          <span lang="en" className="line-through">
            {title}
          </span>
        </p>
        <Button autoFocus variant="outline" className="h-11 text-base text-foreground" onClick={unlessDoubleTap(undo)}>
          <Undo2 aria-hidden className="size-5" />
          復原
        </Button>
      </div>
    )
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
