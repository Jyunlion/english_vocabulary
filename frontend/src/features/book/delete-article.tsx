import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'

export function DeleteArticle({ id }: { id: number }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [asking, setAsking] = useState(false)
  const remove = useMutation({
    mutationFn: () => api(`/readings/${id}`, 'DELETE'),
    onSuccess: async () => {
      await navigate('/book', { replace: true })
      void queryClient.invalidateQueries({ queryKey: ['readings'] })
    },
  })
  if (!asking) {
    return (
      <Button variant="ghost" className="-ml-3 h-11 text-base text-muted-foreground" onClick={() => setAsking(true)}>
        <Trash2 aria-hidden />
        刪除這篇
      </Button>
    )
  }
  return (
    <div className="w-full">
      <p>刪除後不能復原。學過的單字不受影響。</p>
      <div className="mt-3 flex flex-wrap gap-3">
        <Button variant="destructive" className="h-12 text-base" disabled={remove.isPending} onClick={() => remove.mutate()}>
          確定刪除
        </Button>
        <Button variant="outline" className="h-12 text-base" disabled={remove.isPending} onClick={() => setAsking(false)}>
          取消
        </Button>
      </div>
      {remove.error && (
        <p role="alert" className="mt-3 text-destructive">
          {remove.error.message}
        </p>
      )}
    </div>
  )
}
