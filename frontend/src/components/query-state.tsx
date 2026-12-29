import { useEffect, useState, type ReactNode } from 'react'
import { useQueryClient, type Query, type UseQueryResult } from '@tanstack/react-query'
import { CloudOff, RotateCw, TriangleAlert, WifiOff } from 'lucide-react'
import { Link } from 'react-router'
import { IconLine } from '@/components/icon-line'
import { Button } from '@/components/ui/button'
import { ApiError, isUnreachable } from '@/lib/api'
import { forgetRounds } from '@/lib/kept-today'
import { useReconnect } from '@/lib/use-reconnect'

type Props<T> = { query: UseQueryResult<T, Error>; children: (data: T) => ReactNode }

const slowAfterMs = 8000

export function QueryState<T>({ query, children }: Props<T>) {
  const unreachable = query.isError && isUnreachable(query.error)
  const isGone = query.error instanceof ApiError && query.error.status === 404
  const isBroken = query.isError && !(query.error instanceof ApiError)
  useReconnect(unreachable, () => void query.refetch())

  function retry() {
    if (isBroken) forgetRounds()
    void query.refetch()
  }

  if (query.isPending && query.fetchStatus === 'paused') {
    return (
      <div role="status">
        <IconLine Icon={WifiOff}>沒有網路，連上後會自動載入。</IconLine>
      </div>
    )
  }
  if (query.isPending) {
    return (
      <div role="status" className="delayed space-y-4">
        <span className="sr-only">載入中</span>
        <div className="h-40 bg-field" />
        <div className="h-6 w-1/2 bg-muted" />
        <SlowNotice />
      </div>
    )
  }
  if (query.isError) {
    const problem = unreachable ? '現在連不上網站，連上後會自動載入。' : isBroken ? '這一頁打不開，評分過的單字都還在。' : query.error.message
    return (
      <div role="alert" className="mt-4 space-y-4">
        <IconLine Icon={unreachable ? CloudOff : TriangleAlert}>{problem}</IconLine>
        {isGone ? (
          <Button asChild variant="outline" size="lg" className="h-12">
            <Link to="/">回今天</Link>
          </Button>
        ) : (
          <Button variant="outline" size="lg" className="h-12" onClick={retry}>
            <RotateCw aria-hidden />
            再試一次
          </Button>
        )}
      </div>
    )
  }
  return children(query.data)
}

function SlowNotice() {
  const queryClient = useQueryClient()
  const [attempt, setAttempt] = useState(0)
  const [isSlow, setSlow] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), slowAfterMs)
    return () => clearTimeout(timer)
  }, [attempt])

  async function loadAgain() {
    setSlow(false)
    setAttempt(attempt + 1)
    const hanging = { type: 'active', predicate: ({ state }: Query) => state.status === 'pending' } as const
    await queryClient.cancelQueries(hanging)
    await queryClient.refetchQueries(hanging)
  }

  if (!isSlow) return null
  return (
    <div className="space-y-4">
      <p>等得比平常久，網路可能不穩。</p>
      <Button variant="outline" size="lg" className="h-12" onClick={() => void loadAgain()}>
        <RotateCw aria-hidden />
        重新載入
      </Button>
    </div>
  )
}
