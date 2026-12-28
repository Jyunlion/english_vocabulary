import { Link } from 'react-router'
import { ContentNews } from '@/components/content-news'
import { Button } from '@/components/ui/button'

export function UnfinishedImport() {
  return (
    <section>
      <h2 className="text-xl font-bold">單字檔還沒傳完</h2>
      <p className="mt-3">上次傳到一半就停了，有些內容還沒有。再選一次同一個檔案就好，學習進度會保留。</p>
      <Button asChild variant="outline" className="mt-4 h-12 text-base">
        <Link to="/import" state={{ isImporting: true }}>再傳一次</Link>
      </Button>
    </section>
  )
}

export function ContentUpdate({ onDismiss }: { onDismiss: () => void }) {
  return (
    <section>
      <h2 className="text-xl font-bold">單字檔有新內容</h2>
      <ContentNews className="mt-3" />
      <p className="mt-3">重新匯入最新的單字檔才看得到。學習進度會保留，音檔不用再傳。</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button asChild variant="outline" className="h-12 text-base">
          <Link to="/import" state={{ isImporting: true }}>去匯入</Link>
        </Button>
        <Button variant="ghost" className="h-12 text-base" onClick={onDismiss}>
          先不用
        </Button>
      </div>
    </section>
  )
}
