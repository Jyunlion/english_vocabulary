import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { ChevronDown, Download, History, Upload } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Figures } from '@/components/figures'
import { Button } from '@/components/ui/button'
import { replaceCopies } from '@/features/book/offline-copy'
import { api } from '@/lib/api'
import { readBackup, type BackupFile } from '@/lib/backup-file'
import { studyDay } from '@/lib/kept-today'
import { dayLabel } from '@/features/learned/day-label'
import { useSavedBackup } from '@/lib/device-backup'
import { forgetEditedNotes } from '@/lib/use-word-note'
import { cn } from '@/lib/utils'

export function ProgressBackup({ learnedCount, isMain }: { learnedCount: number; isMain: boolean }) {
  const queryClient = useQueryClient()
  const picker = useRef<HTMLInputElement>(null)
  const question = useRef<HTMLDivElement>(null)
  const { data: automatic } = useSavedBackup()
  const [backup, setBackup] = useState<BackupFile | null>(null)
  const [downloaded, setDownloaded] = useState(false)
  const [unreadable, setUnreadable] = useState(false)
  const restore = useMutation({
    mutationFn: ({ file }: BackupFile) => api<{ missingReadings: number }>('/backup', 'PUT', file),
    onSuccess: () => {
      setBackup(null)
      forgetEditedNotes()
      replaceCopies()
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
    <section className={cn(isMain && '-mx-5 bg-field px-5 pt-5 pb-2 sm:mx-0 sm:px-8')}>
      <h2 className="text-xl font-bold">備份學習進度</h2>
      {learnedCount > 0 && (
        <div className="mt-3">
          <Figures isSmall spoken={`現在學過 ${learnedCount} 個單字`} figures={[{ count: learnedCount, name: '學過的單字' }]} />
        </div>
      )}
      <input
        ref={picker}
        type="file"
        accept=".json,application/json"
        aria-label="備份檔"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => void choose(event)}
      />
      <div className="mt-4 flex flex-wrap gap-3">
        <Button asChild variant={isMain ? 'default' : 'outline'} className="h-12 text-base">
          <a href="/api/backup" download onClick={() => setDownloaded(true)}>
            <Download aria-hidden className="size-5" />
            下載備份
          </a>
        </Button>
      </div>
      {downloaded && (
        <p role="status" className="mt-4">
          下載到這台裝置了，檔名是 vocabulary-progress 加今天的日期
        </p>
      )}
      <details className="group/fold mt-4 border-t border-foreground/15">
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 outline-none hover:bg-foreground/5 focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <History aria-hidden className="size-5 shrink-0" />
          <span className="flex-1 group-open/fold:font-bold">換回以前的進度</span>
          <ChevronDown aria-hidden className="size-5 shrink-0 group-open/fold:rotate-180" />
        </summary>
        <div className="space-y-3 pt-1 pb-5">
          {automatic && (
            <div className="flex flex-wrap items-center gap-x-4">
              <p className="flex-1">
                自動備份，{dayLabel(studyDay(automatic.createdAt), studyDay())}
                <span className="block text-muted-foreground">學過 {automatic.learnedCount.toLocaleString('en-US')} 個，存在這台裝置</span>
              </p>
              <Button variant="outline" className="h-12 text-base" onClick={() => chooseAutomatic(automatic)}>
                用這份還原
              </Button>
            </div>
          )}
          <Button variant="outline" className="h-12 text-base" disabled={restore.isPending} onClick={() => picker.current?.click()}>
            <Upload aria-hidden className="size-5" />
            選備份檔
          </Button>
        </div>
      </details>
      {backup && (
        <div ref={question} className="my-4 scroll-mb-6 border-2 border-foreground bg-background px-5 py-5">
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
            <Button className="h-12 px-6 text-base" disabled={restore.isPending} onClick={cancel}>
              取消
            </Button>
            <Button variant="outline" className="h-12 px-6 text-base" disabled={restore.isPending} onClick={() => restore.mutate(backup)}>
              {restore.isPending ? '還原中' : '還原'}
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
          已還原學習進度。{(restore.data?.missingReadings ?? 0) > 0 && `有 ${restore.data.missingReadings} 篇短文還沒匯入，匯入後請再還原一次同一份備份。`}
        </p>
      )}
    </section>
  )
}
