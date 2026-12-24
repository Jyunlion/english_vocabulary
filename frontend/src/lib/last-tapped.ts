let tapped: Element | null = null

document.addEventListener('click', ({ target }) => (tapped = target instanceof Element ? target : null), { capture: true })

const gap = 24

export function showTappedAbove(panel: Element) {
  if (!tapped?.isConnected || panel.contains(tapped)) return
  const covered = tapped.getBoundingClientRect().bottom + gap - panel.getBoundingClientRect().top
  if (covered > 0) window.scrollBy(0, covered)
}
