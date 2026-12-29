import { useLayoutEffect, useRef, type RefObject } from 'react'

const roomAbove = 16

export function useHeldPlace(tiles: RefObject<HTMLElement | null>, chosen: string | null, shownOfPanel = Infinity) {
  const held = useRef<{ tile: HTMLElement; top: number } | null>(null)

  useLayoutEffect(() => {
    queueMicrotask(() => {
      if (held.current) showPanel(held.current.tile, held.current.top, shownOfPanel)
      else tiles.current?.querySelector('[data-chosen]')?.scrollIntoView({ block: 'start' })
    })
  }, [tiles, chosen, shownOfPanel])

  return (tile: HTMLElement) => {
    held.current = { tile, top: tile.getBoundingClientRect().top }
  }
}

function showPanel(tile: HTMLElement, top: number, shownOfPanel: number) {
  scrollDown(tile.getBoundingClientRect().top - top)
  const panel = document.getElementById(tile.getAttribute('aria-controls') ?? '')
  if (!panel) return
  const place = panel.getBoundingClientRect()
  const hiddenBelow = Math.min(place.bottom, place.top + shownOfPanel) - window.innerHeight
  if (hiddenBelow > 0) scrollDown(Math.min(hiddenBelow, tile.getBoundingClientRect().top - roomAbove))
}

function scrollDown(distance: number) {
  if (distance !== 0) window.scrollBy(0, distance)
}
