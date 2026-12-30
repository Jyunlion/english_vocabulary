const awayLongEnoughMs = 10 * 60_000
const reloadedKey = 'reloaded-from-version'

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

export function reloadOnce(reload = () => location.reload()) {
  const running = runningScript() ?? ''
  if (sessionStorage.getItem(reloadedKey) === running) return false
  sessionStorage.setItem(reloadedKey, running)
  reload()
  return true
}

function runningScript() {
  return document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.getAttribute('src')
}

async function hasNewVersion() {
  const running = runningScript()
  if (!running) return false
  try {
    const response = await fetch('/', { cache: 'no-cache' })
    const page = response.ok ? await response.text() : ''
    return page.includes('/assets/') && !page.includes(running)
  } catch {
    return false
  }
}
