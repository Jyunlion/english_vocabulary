import { useEffect } from 'react'
import { useLocation } from 'react-router'

export const siteName = '字彙'

export function showPageTitle(name?: string) {
  document.title = name ? `${name}｜${siteName}` : siteName
}

export function usePageTitle(name: string | undefined) {
  const { pathname } = useLocation()
  useEffect(() => {
    if (name) showPageTitle(name)
  }, [name, pathname])
}
