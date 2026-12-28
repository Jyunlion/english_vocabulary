import { useState, type ComponentProps, type ReactNode } from 'react'
import { useLocation } from 'react-router'

const opened = new Map<string, boolean>()

type Props = Omit<ComponentProps<'details'>, 'open' | 'onToggle'> & { name: string; startsOpen?: boolean; summary: ReactNode }

export function KeptDetails({ name, startsOpen = false, summary, children, ...props }: Props) {
  const { key } = useLocation()
  const place = `${key} ${name}`
  const isOpen = opened.get(place) ?? startsOpen
  const [hasOpened, setHasOpened] = useState(isOpen)

  function rememberToggle(open: boolean) {
    opened.set(place, open)
    if (open) setHasOpened(true)
  }

  return (
    <details {...props} open={isOpen} onToggle={(event) => rememberToggle(event.currentTarget.open)}>
      {summary}
      {(hasOpened || isOpen) && children}
    </details>
  )
}
