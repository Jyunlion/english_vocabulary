import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

type Props = { to: string; action: string; children: ReactNode }

export function EmptyState({ to, action, children }: Props) {
  return (
    <div className="bg-field px-5 py-8 sm:px-8">
      <p className="text-xl font-bold">{children}</p>
      <Button asChild className="mt-6 h-14 w-full text-lg sm:w-56">
        <Link to={to}>{action}</Link>
      </Button>
    </div>
  )
}
