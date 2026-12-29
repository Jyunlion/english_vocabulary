const fields = new Map<Element, boolean>()
const darkMode = '(prefers-color-scheme: dark)'

let watcher: IntersectionObserver | undefined

function isFieldAtTop() {
  const { clientWidth } = document.documentElement
  return [...fields].some(([field, isAtTop]) => isAtTop && field.isConnected && field.getBoundingClientRect().width >= clientWidth)
}

function paint() {
  const root = document.documentElement
  root.toggleAttribute('data-field-top', isFieldAtTop())
  const color = getComputedStyle(root).backgroundColor
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) meta.content = color
}

function watchTopLine() {
  return new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) if (fields.has(target)) fields.set(target, isIntersecting)
      paint()
    },
    { rootMargin: '0px 0px -100% 0px' },
  )
}

export function followScreenTop() {
  requestAnimationFrame(paint)
  window.matchMedia(darkMode).addEventListener('change', paint)
  window.addEventListener('resize', paint)
}

export function fieldAtTop(field: HTMLElement) {
  if (typeof IntersectionObserver === 'undefined') return
  watcher ??= watchTopLine()
  fields.set(field, false)
  watcher.observe(field)
  return () => {
    fields.delete(field)
    watcher?.unobserve(field)
    requestAnimationFrame(paint)
  }
}
