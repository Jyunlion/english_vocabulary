import { useLayoutEffect, useRef } from 'react'
import { canMove } from '@/lib/motion'

const growingMs = 200
const tapStillFreshMs = 1000

let tapped: { bottom: number; at: number } | null = null

export function rememberField(field: Element | null) {
  tapped = field && { bottom: field.getBoundingClientRect().bottom, at: performance.now() }
}

export function useGrowingField() {
  const field = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const from = tapped
    tapped = null
    if (!field.current || !from || performance.now() - from.at > tapStillFreshMs || !canMove()) return
    const { top, height } = field.current.getBoundingClientRect()
    const hidden = Math.min(Math.max(height - (from.bottom - top), 0), height)
    field.current.animate({ clipPath: [`inset(0 0 ${hidden}px 0)`, 'inset(0)'] }, { duration: growingMs, easing: 'cubic-bezier(0.3, 0, 0.1, 1)' })
  }, [])
  return field
}
