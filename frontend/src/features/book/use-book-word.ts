import { useQuery } from '@tanstack/react-query'
import { baseForms } from '@/lib/glosses'
import { searchQuery, type SearchResult } from './api'

export function useBookWord(spelled: string) {
  const { data, isLoading, failureCount } = useQuery(searchQuery(spelled.toLowerCase()))
  return { bookWord: data && bookWordAmong(data.words, spelled), isLooking: isLoading && failureCount === 0 }
}

export function bookWordAmong(words: SearchResult[], spelled: string) {
  const typed = spelled.toLowerCase()
  const forms = [typed, ...baseForms(typed)]
  const matches = words.filter(({ headword }) => forms.includes(headword.toLowerCase()))
  return matches.find(({ status }) => status !== 'new') ?? matches.at(0)
}
