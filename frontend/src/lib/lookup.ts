import { createContext, useContext } from 'react'

export const LookupContext = createContext<((headword: string) => void) | null>(null)

export function useLookup() {
  return useContext(LookupContext)
}
