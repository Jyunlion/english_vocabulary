import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { StateField, stateButton } from './state-field'

type Props = { to: string; state?: object; action: string; children: ReactNode }

export function EmptyState({ to, state, action, children }: Props) {
  return (
    <StateField title={children}>
      <Button asChild className={stateButton}>
        <Link to={to} state={state}>{action}</Link>
      </Button>
    </StateField>
  )
}

export function NothingLearned({ hasWords, children }: { hasWords: boolean; children: string }) {
  if (hasWords) return <EmptyState to="/study" action="開始學">{children}</EmptyState>
  return <NoWords />
}

export function NoWords() {
  return (
    <EmptyState to="/import" action="匯入單字檔和音檔">
      還沒有單字
    </EmptyState>
  )
}
