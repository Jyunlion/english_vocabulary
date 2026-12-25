import type { Summary } from './summary'

const storageKey = 'target-date'

export type ExamPlan = Pick<Summary, 'date' | 'targetDate'>

export function deviceTargetDate() {
  return localStorage.getItem(storageKey) ?? ''
}

export function forgetDeviceTargetDate() {
  localStorage.removeItem(storageKey)
}

export function targetDateOf({ targetDate }: Pick<Summary, 'targetDate'>) {
  return targetDate ?? deviceTargetDate()
}

export function isPreparingExam(plan: ExamPlan) {
  return targetDateOf(plan) > plan.date
}
