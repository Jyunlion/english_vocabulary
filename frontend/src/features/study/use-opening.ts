import { useLayoutEffect, useRef, type RefObject } from 'react'

const openingMs = 220
const timing: KeyframeAnimationOptions = { duration: openingMs, easing: 'cubic-bezier(0.3, 0, 0.1, 1)', fill: 'backwards' }

type Place = { left: number; top: number; fontSize: number }
type Layout = { cover: DOMRect | undefined; places: Map<string, Place> }

function coverIn(field: HTMLElement) {
  return field.querySelector('[data-cover]')
}

function layoutOf(field: HTMLElement): Layout {
  const places = new Map<string, Place>()
  for (const element of field.querySelectorAll<HTMLElement>('[data-opens]')) {
    const { left, top } = element.getBoundingClientRect()
    places.set(element.dataset.opens!, { left, top, fontSize: parseFloat(getComputedStyle(element).fontSize) })
  }
  return { cover: coverIn(field)?.getBoundingClientRect(), places }
}

function canMove() {
  return typeof Element.prototype.animate === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function animateFrom(before: Layout, field: HTMLElement) {
  const after = layoutOf(field)
  field.animate({ zIndex: [1, 1] }, timing)
  if (before.cover && after.cover) {
    const { width, top, height } = after.cover
    coverIn(field)?.animate({ transform: [`scale(${before.cover.width / width}, ${(before.cover.bottom - top) / height})`, 'none'] }, timing)
  }
  for (const element of field.querySelectorAll<HTMLElement>('[data-opens]')) {
    const name = element.dataset.opens!
    const from = before.places.get(name)
    const to = after.places.get(name)!
    if (!from) {
      element.animate({ opacity: [0, 0, 1] }, timing)
      continue
    }
    const scale = name === 'word' ? from.fontSize / to.fontSize : 1
    element.animate({ transform: [`translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${scale})`, 'none'], transformOrigin: ['0 0', '0 0'] }, timing)
  }
}

function scrollToTop() {
  window.scrollTo(0, 0)
}

export function useOpening(field: RefObject<HTMLElement | null>, isOpen: boolean, scrollToAnswer = scrollToTop) {
  const before = useRef<Layout | null>(null)

  useLayoutEffect(() => {
    const layout = before.current
    before.current = null
    if (!isOpen || !layout || !field.current) return
    scrollToAnswer()
    if (canMove()) animateFrom(layout, field.current)
  }, [isOpen, field, scrollToAnswer])

  return function rememberLayout() {
    if (field.current) before.current = layoutOf(field.current)
  }
}
