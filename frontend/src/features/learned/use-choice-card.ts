import { useEffect, useRef } from 'react'

type ChoiceCardState = { terms: string[]; chosen: string | null; onChosen: (term: string) => void; onNext: () => void }

export function useChoiceCard({ terms, chosen, onChosen, onNext }: ChoiceCardState) {
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [])

  useEffect(() => {
    if (chosen) window.scrollTo(0, document.documentElement.scrollHeight)
  }, [chosen])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      const term = terms[Number(event.key) - 1]
      if (!chosen && term) onChosen(term)
      if (chosen && event.key === ' ' && !(event.target instanceof HTMLElement && event.target.closest('button, a, summary'))) {
        event.preventDefault()
        onNext()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  return heading
}
