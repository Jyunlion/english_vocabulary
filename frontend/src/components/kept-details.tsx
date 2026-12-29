import { use, useState, type ComponentProps, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { StartsOpenContext } from '@/lib/starts-open'

const opened = new Map<string, boolean>()

type Props = Omit<ComponentProps<'details'>, 'open' | 'onToggle'> & { name: string; startsOpen?: boolean; keptFor?: string; summary: ReactNode }

export function KeptDetails({ name, startsOpen, keptFor, summary, children, ...props }: Props) {
  const { key } = useLocation()
  const opensHere = use(StartsOpenContext)
  const place = `${keptFor ?? key} ${name}${opensHere ? ' opened' : ''}`
  const isOpen = opened.get(place) ?? startsOpen ?? opensHere
  const [hasOpened, setHasOpened] = useState(isOpen)

  function rememberToggle(open: boolean) {
    opened.set(place, open)
    if (open) setHasOpened(true)
  }

  return (
    <details {...props} open={isOpen} onToggle={(event) => rememberToggle(event.currentTarget.open)}>
      {summary}
      {(hasOpened || isOpen) && <StartsOpenContext value={false}>{children}</StartsOpenContext>}
    </details>
  )
}
