import { useEffect, useRef } from 'react'
import { useOpening } from '@/features/study/use-opening'
import { isProceedKey } from '@/lib/shortcuts'

const spaceAboveVerdict = 16

type ChoiceCardState = { terms: string[]; chosen: string | null; onChosen: (term: string) => void; onNext: () => void }

function scrollToVerdict() {
  const verdict = document.querySelector('[data-verdict]')
  const spaceAbove = verdict ? parseFloat(getComputedStyle(verdict).scrollMarginTop) || spaceAboveVerdict : 0
  const verdictTop = verdict ? verdict.getBoundingClientRect().top + window.scrollY - spaceAbove : Infinity
  window.scrollTo(0, Math.min(document.documentElement.scrollHeight, Math.max(0, verdictTop)))
}

export function useChoiceCard({ terms, chosen, onChosen, onNext }: ChoiceCardState) {
  const heading = useRef<HTMLHeadingElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const rememberLayout = useOpening(stage, chosen !== null, scrollToVerdict)

  function choose(term: string) {
    rememberLayout()
    onChosen(term)
  }

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      const term = terms[Number(event.key) - 1]
      if (!chosen && term) choose(term)
      if (chosen && isProceedKey(event)) {
        event.preventDefault()
        onNext()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  return { heading, stage, choose }
}
