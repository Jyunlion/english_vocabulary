import type { ComponentType } from 'react'
import { recordProblem } from '@/lib/problems'
import type * as Pages from './later-pages'

export type PageName = keyof typeof Pages
type LaterPages = Record<PageName, ComponentType>
type Loading = { finished: Promise<void>; soon: Promise<void> }

const keepLastPageMs = 1000

let pages: LaterPages | 'missing' | undefined
let loading: Loading | undefined
let isWanted = false
const followers = new Set<() => void>()

export const laterPages = () => pages

export function followLaterPages(follower: () => void) {
  followers.add(follower)
  return () => followers.delete(follower)
}

export function loadLaterPages() {
  if (typeof pages === 'object') return Promise.resolve()
  loading ??= startLoading()
  return loading.finished
}

export function shortWait() {
  isWanted = true
  loading ??= startLoading()
  return loading.soon
}

export function tryAgain() {
  show(undefined)
}

function startLoading(): Loading {
  const finished = import('./later-pages').then(show, (error: unknown) => {
    recordProblem('頁面下載不完整', error)
    show(isWanted || pages === 'missing' ? 'missing' : undefined)
  })
  return { finished, soon: Promise.race([finished, new Promise<void>((resolve) => setTimeout(resolve, keepLastPageMs))]) }
}

function show(found: typeof pages) {
  pages = found
  loading = undefined
  isWanted = false
  for (const follower of followers) follower()
}
