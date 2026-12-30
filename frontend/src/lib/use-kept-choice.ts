import { useState } from 'react'
import { useLocation } from 'react-router'

const choices = new Map<string, string | null>()

export const forgetKeptChoices = () => choices.clear()

export function useKeptChoice(name: string, startsWith: string | null = null) {
  const { key } = useLocation()
  const place = `${key} ${name}`
  const [, redraw] = useState(0)
  const choice = choices.has(place) ? choices.get(place) : startsWith

  function toggle(next: string) {
    choices.set(place, next === choice ? null : next)
    redraw((count) => count + 1)
  }

  return [choice, toggle] as const
}
