import { useEffect, useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Summary } from '@/lib/summary'
import { deviceTargetDate, forgetDeviceTargetDate } from '@/lib/target-date'

type PlanChange = { targetDate: string } | { daysPerWeek: number }

export function useSaveExamPlan() {
  const queryClient = useQueryClient()
  return useMutation({
    scope: { id: 'exam-plan' },
    mutationFn: async (change: PlanChange) => {
      await api('/settings', 'PUT', change)
      if ('targetDate' in change) forgetDeviceTargetDate()
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['summary'], exact: true }),
  })
}

export function useShareTargetDate({ date, targetDate }: Pick<Summary, 'date' | 'targetDate'>) {
  const { mutate } = useSaveExamPlan()
  const hasTried = useRef(false)
  useEffect(() => {
    const onDevice = deviceTargetDate()
    if (hasTried.current || !onDevice) return
    hasTried.current = true
    if (targetDate || onDevice <= date) forgetDeviceTargetDate()
    else mutate({ targetDate: onDevice })
  }, [date, targetDate, mutate])
}
