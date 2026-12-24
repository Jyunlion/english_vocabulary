import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { readBackup, type BackupFile } from '@/lib/backup-file'
import { deviceBackup } from '@/lib/device-backup'

export function ProgressBackup({ learnedCount }: { learnedCount: number }) {
  const queryClient = useQueryClient()
  const picker = useRef<HTMLInputElement>(null)
  const question = useRef<HTMLDivElement>(null)
  const { data: automatic } = useQuery({ queryKey: ['device-backup'], queryFn: deviceBackup, networkMode: 'always' })
  const [backup, setBackup] = useState<BackupFile | null>(null)
  const [downloaded, setDownloaded] = useState(false)
  const [unreadable, setUnreadable] = useState(false)
  const restore = useMutation({
    mutationFn: ({ file }: BackupFile) => api('/backup', 'PUT', file),
    onSuccess: () => {
      setBackup(null)
      for (const key of ['summary', 'sections', 'readings', 'learned', 'exam-results']) void queryClient.invalidateQueries({ queryKey: [key] })
    },
  })

  useEffect(() => {
    question.current?.scrollIntoView({ block: 'nearest' })
  }, [backup])

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    restore.reset()
    const next = await readBackup(file)
    setBackup(next)
    setUnreadable(next === null)
  }

  function chooseAutomatic(saved: BackupFile) {
    restore.reset()
    setUnreadable(false)
    setBackup(saved)
  }

  function cancel() {
    setBackup(null)
    restore.reset()
  }

  const error = unreadable ? '這不是學習進度的備份檔。單字檔和音檔請在「匯入內容」按「選擇檔案」。' : restore.error?.message
  return (
    <section>
      <h2 className="text-xl font-bold">備份學習進度</h2>
      <p className="mt-3">進度平常就存在網站上，換手機時登入同一個網址就看得到。備份檔是多留一份，有每個單字的複習紀錄、你寫的記法和貼上的文章，不含音檔。</p>
      <input
        ref={picker}
        type="file"
        accept=".json,application/json"
        aria-label="備份檔"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => void choose(event)}
      />
      <div className="mt-5 flex flex-wrap gap-3">
        <Button asChild variant="outline" className="h-12 text-base">
          <a href="/api/backup" download onClick={() => setDownloaded(true)}>
            下載備份
          </a>
        </Button>
        <Button variant="ghost" className="h-12 text-base" disabled={restore.isPending} onClick={() => picker.current?.click()}>
          從備份還原
        </Button>
      </div>
      {automatic && (
        <p className="mt-4">
          這台裝置在 {automatic.createdAt.toLocaleDateString('zh-TW', { month: 'long', day: 'numeric' })} 自動留了一份，學過 {automatic.learnedCount} 個單字。
          <button type="button" className="block min-h-11 underline underline-offset-4" onClick={() => chooseAutomatic(automatic)}>
            用這份還原
          </button>
        </p>
      )}
      {downloaded && (
        <p role="status" className="mt-4">
          備份檔已經交給瀏覽器下載，檔名是 vocabulary-progress 加上今天的日期。
        </p>
      )}
      {backup && (
        <div ref={question} className="mt-6 scroll-mb-6 bg-field px-5 py-6">
          <p>
            {backup.createdAt.toLocaleString('zh-TW', { dateStyle: 'medium', timeStyle: 'short' })} 的備份，學過 {backup.learnedCount}{' '}
            個單字。
            {learnedCount > 0 && `還原後，現在學過的 ${learnedCount} 個單字會被取代，你寫的記法和貼上的文章也會換成備份裡的。`}
          </p>
          {backup.learnedCount < learnedCount && (
            <p className="mt-3 font-bold">
              這份備份比較舊，還原後會少 {learnedCount - backup.learnedCount} 個學過的單字，不能復原。想保留的話，先下載一份現在的備份。
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            <Button className="h-12 px-6 text-base" disabled={restore.isPending} onClick={() => restore.mutate(backup)}>
              {restore.isPending ? '還原中' : '還原'}
            </Button>
            <Button variant="outline" className="h-12 px-6 text-base" disabled={restore.isPending} onClick={cancel}>
              取消
            </Button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-4 text-destructive">
          {error}
        </p>
      )}
      {restore.isSuccess && (
        <p role="status" className="mt-4">
          已還原學習進度。
        </p>
      )}
    </section>
  )
}
