import { useEffect, useState } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'

export type Loading = Pick<UseQueryResult, 'isPending' | 'fetchStatus'>

const longestWaitMs = 1000

export function useSettled(queries: Loading[]) {
  const [isSettled, setIsSettled] = useState(false)
  const isWaiting = queries.some(({ isPending, fetchStatus }) => isPending && fetchStatus === 'fetching')
  if (!isWaiting && !isSettled) setIsSettled(true)
  useEffect(() => {
    const timer = window.setTimeout(() => setIsSettled(true), longestWaitMs)
    return () => window.clearTimeout(timer)
  }, [])
  return isSettled || !isWaiting
}
