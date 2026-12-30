import { useEffect, useLayoutEffect, type RefObject } from 'react'
import { useLocation } from 'react-router'
import { showPageTitle } from '@/lib/page-title'
import { pageName } from './page-names'

const longestArrivalMs = 10_000

export function useNamedPages(isSignedIn: boolean) {
  const { pathname } = useLocation()
  useLayoutEffect(() => {
    showPageTitle(isSignedIn ? pageName(pathname) : undefined)
  }, [pathname, isSignedIn])
}

export function useHeadingOnArrival(page: RefObject<HTMLElement | null>, hasShownPage: RefObject<boolean>) {
  useEffect(() => {
    const arrivedOn = page.current
    if (!hasShownPage.current || !arrivedOn) return
    const focusHeading = () => {
      const heading = arrivedOn.querySelector('h1')
      if (!heading || document.activeElement !== document.body) return
      heading.tabIndex = -1
      heading.focus({ preventScroll: true })
    }
    const arriving = new MutationObserver(focusHeading)
    const settle = () => arriving.disconnect()
    const timer = window.setTimeout(settle, longestArrivalMs)
    arriving.observe(arrivedOn, { childList: true, subtree: true })
    window.addEventListener('pointerdown', settle, { once: true })
    window.addEventListener('keydown', settle, { once: true })
    focusHeading()
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointerdown', settle)
      window.removeEventListener('keydown', settle)
      settle()
    }
  }, [page, hasShownPage])
}
