import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { savedFirst, waitingCount } from '@/lib/outbox'
import { missedUsesKey, replaceMissedUses, type MissedUse } from './missed-uses'
import { replaceUseResults, useResultsKey, type UseResults } from './use-results'

type UseAnswers = { missed: MissedUse[]; results: UseResults }

export const useAnswersPath = '/use-answers'

function onDevice() {
  return [missedUsesKey, useResultsKey].map((key) => localStorage.getItem(key)).join()
}

async function sync() {
  return savedFirst(async () => {
    const before = onDevice()
    const answers = await api<UseAnswers>(useAnswersPath)
    if (waitingCount() > 0 || onDevice() !== before) return null
    replaceMissedUses(answers.missed)
    replaceUseResults(answers.results)
    return answers
  })
}

export function useSyncedUses() {
  return useQuery({ queryKey: ['use-answers'], queryFn: sync, retry: false, networkMode: 'always' })
}
