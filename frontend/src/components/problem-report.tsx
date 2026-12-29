import { useState } from 'react'
import { FoldSummary } from '@/components/fold-summary'
import { Button } from '@/components/ui/button'
import { useOutbox } from '@/lib/outbox'
import { problemReport } from '@/lib/problems'

export function ProblemReport() {
  const { waiting } = useOutbox()
  const [copied, setCopied] = useState<boolean | null>(null)
  const report = problemReport(waiting)

  async function copy() {
    try {
      await navigator.clipboard.writeText(report)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <>
      <Button variant="outline" className="h-12 text-base" onClick={() => void copy()}>
        複製問題紀錄
      </Button>
      {copied !== null && (
        <p role="status" className="mt-3">
          {copied ? '複製好了，貼給維護網站的人' : '沒辦法自動複製，請打開下面的內容，長按選取後複製。'}
        </p>
      )}
      <details className="mt-3">
        <FoldSummary>看紀錄的內容</FoldSummary>
        <pre className="bg-field p-4 text-sm break-words whitespace-pre-wrap select-text">{report}</pre>
      </details>
    </>
  )
}
