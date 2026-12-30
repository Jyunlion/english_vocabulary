import { useEffect, useState, type ReactNode } from 'react'
import { useQueryClient, type Query, type UseQueryResult } from '@tanstack/react-query'
import { CloudOff, RotateCw, SearchX, TriangleAlert, WifiOff } from 'lucide-react'
import { Link } from 'react-router'
import { StateField, stateButton } from '@/components/state-field'
import { Button } from '@/components/ui/button'
import { ApiError, isUnreachable } from '@/lib/api'
import { forgetRounds } from '@/lib/kept-today'
import { useReconnect } from '@/lib/use-reconnect'
import { cn } from '@/lib/utils'

type Props<T> = { query: UseQueryResult<T, Error>; fieldClass?: string; frame?: ReactNode; children: (data: T) => ReactNode }

const slowAfterMs = 8000

export function QueryState<T>({ query, fieldClass, frame, children }: Props<T>) {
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
      <StateField role="status" Icon={WifiOff} className={fieldClass} title="沒有網路，連上後會自動載入" />
    )
  }
  if (query.isPending) {
    return <Waiting fieldClass={fieldClass} frame={frame} />
  }
  if (query.isError) {
    const problem = unreachable ? '現在連不上網站，連上後會自動載入' : isBroken ? '這一頁打不開，評分過的單字都還在' : query.error.message
    return (
      <StateField role="alert" Icon={unreachable ? CloudOff : isGone ? SearchX : TriangleAlert} className={fieldClass} title={problem}>
        {isGone ? (
          <Button asChild className={stateButton}>
            <Link to="/">回到今天</Link>
          </Button>
        ) : (
          <Button className={stateButton} onClick={retry}>
            <RotateCw aria-hidden className="size-5" />
            再試一次
          </Button>
        )}
      </StateField>
    )
  }
  return children(query.data)
}

export function Waiting({ fieldClass, frame, onLoadAgain }: { fieldClass?: string; frame?: ReactNode; onLoadAgain?: () => void }) {
  const { isSlow, loadAgain } = useSlowNotice()
  const again = (
    <Button className={stateButton} onClick={onLoadAgain ?? (() => void loadAgain())}>
      <RotateCw aria-hidden className="size-5" />
      重新載入
    </Button>
  )
  if (isSlow) {
    return (
      <StateField role="status" className={fieldClass} title="等得比平常久，網路可能不穩">
        {again}
      </StateField>
    )
  }
  return (
    <>
      <p role="status" className="sr-only">
        載入中
      </p>
      {frame ?? <div className={cn('delayed min-h-48 bg-field', fieldClass)} />}
    </>
  )
}

function useSlowNotice() {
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

  return { isSlow, loadAgain }
}
