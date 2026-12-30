import { X } from 'lucide-react'
import { Link } from 'react-router'
import { ContentNews } from '@/components/content-news'
import { FoldSummary } from '@/components/fold-summary'
import { Button } from '@/components/ui/button'

export function UnfinishedImport() {
  return (
    <section>
      <h2 className="text-lg font-bold">單字檔還沒傳完</h2>
      <p className="mt-2">再選一次同一個檔案，學習進度會保留。</p>
      <Button asChild variant="outline" className="mt-4 h-12 text-base">
        <Link to="/import" state={{ isImporting: true }}>再傳一次</Link>
      </Button>
    </section>
  )
}

export function ContentUpdate({ onDismiss }: { onDismiss: () => void }) {
  return (
    <section>
      <h2 className="text-lg font-bold">單字檔有新內容</h2>
      <p className="mt-1">學習進度會保留，音檔不用再傳。</p>
      <details>
        <FoldSummary>加了什麼</FoldSummary>
        <ContentNews className="mt-1 mb-3" />
      </details>
      <div className="mt-1 flex flex-wrap gap-3">
        <Button asChild variant="outline" className="h-12 text-base">
          <Link to="/import" state={{ isImporting: true }}>去匯入</Link>
        </Button>
        <Button variant="ghost" className="h-12 text-base" onClick={onDismiss}>
          <X aria-hidden />
          先不用
        </Button>
      </div>
    </section>
  )
}
