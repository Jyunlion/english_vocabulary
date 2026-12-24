import { daysBeforeRedoing } from '@/features/book/stories'

export function RedoNotice() {
  return <p className="mt-3">第一次就答錯的，{daysBeforeRedoing} 天後會在「今天」請你再做一次。</p>
}
