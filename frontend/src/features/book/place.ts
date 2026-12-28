import { useQuery } from '@tanstack/react-query'
import { searchQuery, type SearchResult } from './api'

export type Place = { kind: 'page' | 'track'; number: number }

const askedPage = /^(?:第|p\.?|page)?\s*([1-9]\d{0,2})\s*頁?$/
const askedTrack = /^(?:mp3\s*(\d{1,3})|(0\d{2}))$/

export function placeIn(text: string): Place | null {
  const asked = text.trim().toLowerCase()
  const page = askedPage.exec(asked)
  if (page) return { kind: 'page', number: Number(page[1]) }
  const track = askedTrack.exec(asked)
  return track && { kind: 'track', number: Number(track[1] ?? track[2]) }
}

export function wordsAt<T extends Pick<SearchResult, 'page' | 'track'>>(words: T[], { kind, number }: Place) {
  return words.filter((word) => word[kind] === number)
}

export function trackName(track: number) {
  return `MP3 ${String(track).padStart(3, '0')}`
}

export function describePlace({ kind, number }: Place) {
  return kind === 'page' ? `書本第 ${number} 頁` : `${trackName(number)} `
}

export function usePage(page: string) {
  return useQuery(searchQuery(`第${page}頁`))
}

export function pagePath(page: number | string) {
  return `/pages/${page}`
}

export function pageLink(page: number | string) {
  return `/book?q=${encodeURIComponent(`第${page}頁`)}`
}
