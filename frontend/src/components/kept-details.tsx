import type { ComponentProps } from 'react'
import { useLocation } from 'react-router'

const opened = new Map<string, boolean>()

type Props = Omit<ComponentProps<'details'>, 'open' | 'onToggle'> & { name: string; startsOpen?: boolean }

export function KeptDetails({ name, startsOpen = false, ...props }: Props) {
  const { key } = useLocation()
  const place = `${key} ${name}`
  return <details {...props} open={opened.get(place) ?? startsOpen} onToggle={(event) => opened.set(place, event.currentTarget.open)} />
}
