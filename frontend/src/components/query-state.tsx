import type { ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { ApiError, isUnreachable } from '@/lib/api'
import { forgetRounds } from '@/lib/kept-today'
import { useReconnect } from '@/lib/use-reconnect'

type Props<T> = { query: UseQueryResult<T, Error>; children: (data: T) => ReactNode }

export function QueryState<T>({ query, children }: Props<T>) {
  const unreachable = query.isError && isUnreachable(query.error)
  const isBroken = query.isError && !(query.error instanceof ApiError)
  useReconnect(unreachable, () => void query.refetch())

  function retry() {
    if (isBroken) forgetRounds()
    void query.refetch()
  }

  if (query.isPending && query.fetchStatus === 'paused') {
    return <p role="status">沒有網路。連上後會自動載入。</p>
  }
  if (query.isPending) {
    return (
      <div role="status" className="delayed space-y-4">
        <span className="sr-only">載入中</span>
        <div className="h-40 bg-field" />
        <div className="h-6 w-1/2 bg-muted" />
      </div>
    )
  }
  if (query.isError) {
    return (
      <div role="alert" className="space-y-4">
        <p>{isBroken ? '這一頁打不開，評分過的單字都還在。' : query.error.message}</p>
        {unreachable && <p>連上後這一頁會自動載入。</p>}
        <Button variant="outline" size="lg" className="h-12" onClick={retry}>
          再試一次
        </Button>
      </div>
    )
  }
  return children(query.data)
}
