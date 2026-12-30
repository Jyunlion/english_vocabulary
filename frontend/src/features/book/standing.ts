import type { StudiedWord } from './api'

type Standing = Pick<StudiedWord, 'status' | 'known' | 'dueInDays' | 'postponed' | 'learnedElsewhere'>

const labels = { new: '還沒學', learning: '還在複習', firm: '記牢了' }

export function standingLabel({ status, known, dueInDays, postponed, learnedElsewhere }: Standing) {
  if (status === 'new' && dueInDays !== null) return '還沒回想'
  if (status === 'new' && learnedElsewhere) return '別頁學過了'
  if (status === 'new' && postponed) return '放到最後'
  return status === 'learning' && known ? '早就會' : labels[status]
}

export function standingShape({ status, known, dueInDays, postponed, learnedElsewhere }: Standing) {
  if (status === 'firm') return 'done'
  if (status === 'learning' && known) return 'known'
  if (status === 'learning' || dueInDays !== null || learnedElsewhere) return 'partly'
  return postponed ? 'last' : 'none'
}

export function nextReviewText({ dueInDays }: Standing) {
  if (dueInDays === null) return null
  if (dueInDays === 0) return '今天會考你這個單字。'
  if (dueInDays === 1) return '明天會考你這個單字。'
  if (dueInDays < 60) return `${dueInDays} 天後會再考你。`
  return `約 ${Math.round(dueInDays / 30)} 個月後會再考你。`
}
