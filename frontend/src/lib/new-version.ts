const awayLongEnoughMs = 10 * 60_000

export function reloadIntoNewVersion(reload = () => location.reload()) {
  let hiddenAt = 0
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now()
      return
    }
    if (location.pathname !== '/' || Date.now() - hiddenAt < awayLongEnoughMs) return
    void hasNewVersion().then((isNew) => {
      if (isNew && location.pathname === '/') reload()
    })
  })
}

async function hasNewVersion() {
  const running = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.getAttribute('src')
  if (!running) return false
  try {
    const response = await fetch('/', { cache: 'no-cache' })
    const page = response.ok ? await response.text() : ''
    return page.includes('/assets/') && !page.includes(running)
  } catch {
    return false
  }
}
