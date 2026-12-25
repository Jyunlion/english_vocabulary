import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { useOutdatedContent } from '@/lib/content-revision'

export function ContentUpdate() {
  const { isOutdated, dismiss } = useOutdatedContent()
  if (!isOutdated) return null
  return (
    <section>
      <h2 className="text-xl font-bold">單字檔有新內容</h2>
      <p className="mt-3">重新匯入最新的單字檔，才看得到新的短文、題目和修正過的翻譯。學習進度會保留，音檔不用再傳。</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button asChild variant="outline" className="h-12 text-base">
          <Link to="/import">去匯入</Link>
        </Button>
        <Button variant="ghost" className="h-12 text-base" onClick={dismiss}>
          先不用
        </Button>
      </div>
    </section>
  )
}
