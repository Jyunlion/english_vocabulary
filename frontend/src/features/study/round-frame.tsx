import type { UseQueryResult } from '@tanstack/react-query'
import { QueryState } from '@/components/query-state'
import { useGrowingField } from '@/lib/growing-field'
import { fieldAtTop } from '@/lib/screen-top'
import { LeaveLink } from './leave-link'
import { roundHeader } from './round-header'

export function RoundFrame<T>({ query, leaveTo }: { query: UseQueryResult<T, Error>; leaveTo?: string }) {
  return (
    <>
      <header ref={fieldAtTop} className={roundHeader}>
        <LeaveLink to={leaveTo} />
      </header>
      {query.isSuccess ? (
        <>
          <p role="status" className="sr-only">
            載入中
          </p>
          <EmptyRound />
        </>
      ) : (
        <QueryState query={query} fieldClass="flex-1" frame={<EmptyRound />}>{() => null}</QueryState>
      )}
    </>
  )
}

function EmptyRound() {
  const field = useGrowingField()
  return (
    <>
      <div ref={field} className="flex-1 bg-field" />
      <div className="h-[calc(5.75rem+max(0px,env(safe-area-inset-bottom)-1rem))] shrink-0" />
    </>
  )
}
