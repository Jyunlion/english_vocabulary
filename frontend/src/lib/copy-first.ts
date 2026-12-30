import { useState } from 'react'
import type { QueryClient, UseQueryResult } from '@tanstack/react-query'
import { copySavedOn, savedCopy } from '@/lib/copies'
import { studyDay } from '@/lib/kept-today'

type Moment = Pick<{ dataUpdatedAt: number; isFetching: boolean }, 'dataUpdatedAt' | 'isFetching'>
export type CopyFirst = (queryClient: QueryClient, isWanted: () => boolean) => Promise<void>

export function copyFirst<Body, Data>(queryKey: string[], path: string, read: (body: Body) => Data, { onlyToday = false } = {}): CopyFirst {
  return async (queryClient, isWanted) => {
    const isLoaded = () => queryClient.getQueryData(queryKey) !== undefined
    if (isLoaded() || (onlyToday && (await copySavedOn(path)) !== studyDay())) return
    const body = await savedCopy<Body>(path)
    if (body && isWanted() && !isLoaded()) queryClient.setQueryData(queryKey, read(body), { updatedAt: 0 })
  }
}

export function isCopyBeingRenewed({ dataUpdatedAt, isFetching }: Moment) {
  return dataUpdatedAt === 0 && isFetching
}

export function useIsRenewed({ isSuccess, isFetching, isFetchedAfterMount, failureCount }: UseQueryResult) {
  const isReady = isSuccess && (isFetchedAfterMount || !isFetching || failureCount > 0)
  const [wasReady, setWasReady] = useState(isReady)
  if (isReady && !wasReady) setWasReady(true)
  return isReady || (wasReady && isSuccess)
}
