import { useId, type ReactNode } from 'react'

export function AnswerSpot({ children }: { children: ReactNode }) {
  const id = useId()
  return (
    <div role="group" aria-labelledby={id} data-answer tabIndex={-1} className="outline-none">
      <div id={id}>{children}</div>
    </div>
  )
}
