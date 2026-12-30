let tapped: Element | null = null

document.addEventListener('click', ({ target }) => (tapped = target instanceof Element ? target : null), { capture: true })

const gap = 24
const loadingMs = 1500

export function keepTappedAbove(panel: Element) {
  const word = tapped
  const openedAt = Date.now()
  let top = window.innerHeight
  return () => {
    const grew = top - panel.getBoundingClientRect().top
    top -= grew
    if (!word?.isConnected || panel.contains(word)) return
    const covered = word.getBoundingClientRect().bottom + gap - top
    const wasInView = covered <= grew
    if (covered > 0 && (wasInView || Date.now() - openedAt < loadingMs)) window.scrollBy(0, covered)
  }
}
