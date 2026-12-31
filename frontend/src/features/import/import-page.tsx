import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import { ChevronDown, ChevronLeft, CircleCheck, MessageSquareWarning, TriangleAlert, Upload as UploadIcon } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { Figures } from '@/components/figures'
import { IconLine } from '@/components/icon-line'
import { QueryState } from '@/components/query-state'
import { Steady } from '@/components/steady'
import { ContentNews } from '@/components/content-news'
import { ProblemReport } from '@/components/problem-report'
import { Button } from '@/components/ui/button'
import { renewOfflineCopy } from '@/features/book/offline-copy'
import { dayLabel } from '@/features/learned/day-label'
import { api } from '@/lib/api'
import { useLastImport, type LastImport } from '@/lib/content-revision'
import { forgetOldGlosses } from '@/lib/glosses'
import { useSavedBackup } from '@/lib/device-backup'
import { studyDay } from '@/lib/kept-today'
import { useSummary } from '@/lib/summary'
import { useScreenAwake } from '@/lib/use-screen-awake'
import { cn } from '@/lib/utils'
import { openArchives } from './archives'
import { ProgressBackup } from './progress-backup'
import { runUploads, sortFiles, type Upload } from './uploads'

type AudioTrack = { track: number; hash: string }
type Failure = { upload: Upload; message: string }
type Run = { ending: 'waiting' | 'recorded' | 'unrecorded'; isUpdate: boolean; total: number; finished: number; words: number; readings: number; affixes: number; guides: number; sentences: number; patterns: number; collocations: number; wordForms: number; nearSynonyms: number; mixUps: number; origins: number; usageNotes: number; glosses: number; frequencies: number; audio: number; unchanged: number; failures: Failure[]; ignored: string[] }

const maxListedFiles = 20
const acceptedNames = ['.zip', '.json', '001.mp3']
const mainFieldClass = '-mx-5 bg-field px-5 py-5 sm:mx-0 sm:px-8'
const recordAttempts = 3
const recordAgainAfterMs = 2000

export function ImportPage() {
  const summary = useSummary()
  const audio = useQuery({ queryKey: ['audio'], queryFn: () => api<{ tracks: AudioTrack[] }>('/audio') })
  const lastImport = useLastImport()
  const { state } = useLocation()
  const loading = [summary, audio, lastImport, useSavedBackup()]
  const problems = (
    <details className="group/fold border-y">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 text-muted-foreground outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <MessageSquareWarning aria-hidden className="size-5 shrink-0" />
        <span className="flex-1 group-open/fold:font-bold">網站怪怪的時候</span>
        <ChevronDown aria-hidden className="size-5 shrink-0 group-open/fold:rotate-180" />
      </summary>
      <div className="pt-1 pb-4">
        <ProblemReport />
      </div>
    </details>
  )
  return (
    <>
      <Link to="/" className="mb-4 -ml-1 inline-flex h-11 items-center gap-1 hover:underline">
        <ChevronLeft className="size-5" />
        今天
      </Link>
      <h1 className="text-3xl font-bold">匯入與備份</h1>
      <Steady until={loading}>
        <div className="mt-5 space-y-8 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-10 lg:space-y-0 xl:gap-x-14">
          <QueryState query={summary}>
            {({ wordCount, learnedCount }) => {
              const isBackupFirst = learnedCount > 0 && !state?.isImporting
              const backup = <ProgressBackup key={`backup ${lastImport.data?.importedAt}`} learnedCount={learnedCount} isMain={isBackupFirst} />
              const content = <ContentImport key="content" wordCount={wordCount} audio={audio} last={lastImport.data} isMain={!isBackupFirst} />
              const [first, second] = isBackupFirst ? [backup, content] : [content, backup]
              return (
                <>
                  {first}
                  <div className="space-y-8">
                    {second}
                    {problems}
                  </div>
                </>
              )
            }}
          </QueryState>
          {!summary.isSuccess && problems}
        </div>
      </Steady>
    </>
  )
}

type ContentImportProps = { wordCount: number; audio: UseQueryResult<{ tracks: AudioTrack[] }, Error>; last?: LastImport; isMain: boolean }

function ContentImport({ wordCount, audio, last, isMain }: ContentImportProps) {
  return (
    <section className={cn(isMain && mainFieldClass)}>
      <h2 className="text-xl font-bold">匯入內容</h2>
      <div className="mt-3">
        <QueryState query={audio}>
          {({ tracks }) => (
            <>
              <Figures isSmall spoken={`目前有${describeContent(wordCount, tracks.length, last?.glossCount ?? 0)}`} figures={contentFigures(wordCount, tracks.length, last?.glossCount ?? 0)} />
              {last?.importedAt && !last.unfinished && <p className="mt-2 text-muted-foreground">{dayLabel(studyDay(new Date(last.importedAt)), studyDay())}匯入</p>}
              <div className="mt-4">
                <Uploader tracks={tracks} isFirstImport={wordCount === 0} isMain={isMain} isUnfinished={last?.unfinished === true} importedAt={last?.importedAt} />
              </div>
            </>
          )}
        </QueryState>
      </div>
    </section>
  )
}

type UploaderProps = { tracks: AudioTrack[]; isFirstImport: boolean; isMain: boolean; isUnfinished: boolean; importedAt?: string | null }

function Uploader({ tracks, isFirstImport, isMain, isUnfinished, importedAt }: UploaderProps) {
  const queryClient = useQueryClient()
  const picker = useRef<HTMLInputElement>(null)
  const result = useRef<HTMLElement>(null)
  const leaving = useRef(new AbortController())
  const [run, setRun] = useState<Run | null>(null)
  const [opening, setOpening] = useState(false)
  const uploading = run?.ending === 'waiting'
  useScreenAwake(opening || uploading)

  useEffect(() => {
    const controller = new AbortController()
    leaving.current = controller
    return () => controller.abort()
  }, [])

  const ending = run?.ending
  useEffect(() => {
    if (ending) result.current?.scrollIntoView({ block: ending === 'waiting' ? 'nearest' : 'start' })
  }, [ending, importedAt])

  useEffect(() => {
    if (!uploading) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [uploading])

  async function start(uploads: Upload[], ignored: string[] = []) {
    setRun({ ending: 'waiting', isUpdate: !isFirstImport, total: uploads.length, finished: 0, words: 0, readings: 0, affixes: 0, guides: 0, sentences: 0, patterns: 0, collocations: 0, wordForms: 0, nearSynonyms: 0, mixUps: 0, origins: 0, usageNotes: 0, glosses: 0, frequencies: 0, audio: 0, unchanged: 0, failures: [], ignored })
    const savedHashes = new Map(tracks.map(({ track, hash }) => [track, hash]))
    const { signal } = leaving.current
    const hasWords = uploads.some(({ kind }) => kind !== 'audio')
    const needsRecord = hasWords || run?.ending === 'unrecorded'
    let hasFailedWords = false
    await runUploads(uploads, savedHashes, signal, (upload, outcome) => {
      hasFailedWords ||= outcome.status === 'failed' && upload.kind === 'words'
      setRun((previous) => {
        if (!previous) return previous
        const next = { ...previous, finished: previous.finished + 1 }
        if (outcome.status === 'failed') next.failures = [...previous.failures, { upload, message: outcome.message }]
        else if (outcome.status === 'unchanged') next.unchanged += 1
        else if (upload.kind === 'audio') next.audio += 1
        else {
          next.words += outcome.wordCount
          next.readings += outcome.readingCount
          next.affixes += outcome.affixCount
          next.guides += outcome.guideCount
          next.sentences += outcome.sentenceCount
          next.patterns += outcome.patternCount
          next.collocations += outcome.collocationCount
          next.wordForms += outcome.wordFormCount
          next.nearSynonyms += outcome.nearSynonymCount
          next.mixUps += outcome.mixUpCount
          next.origins += outcome.originCount
          next.usageNotes += outcome.usageNoteCount
          next.glosses += outcome.glossCount
          next.frequencies += outcome.frequencyCount ?? 0
        }
        return next
      })
    })
    const isRecorded = !needsRecord || hasFailedWords || signal.aborted || (await recordFinished())
    if (hasWords) await forgetOldGlosses()
    setRun((previous) => previous && { ...previous, ending: isRecorded ? 'recorded' : 'unrecorded' })
    for (const key of ['summary', 'sections', 'readings', 'affixes', 'guides', 'audio', 'imports', 'glosses']) void queryClient.invalidateQueries({ queryKey: [key] })
    if (hasWords) void renewOfflineCopy().catch(() => undefined)
  }

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const chosen = [...(event.target.files ?? [])]
    event.target.value = ''
    if (chosen.length === 0) return
    setOpening(true)
    const { files, broken } = await openArchives(chosen)
    setOpening(false)
    const { uploads, ignored } = sortFiles(files)
    void start(uploads, [...broken.map((name) => `${name}：打不開這個壓縮檔`), ...ignored.map((file) => file.name)])
  }

  return (
    <>
      {isUnfinished && !run && <p className="mb-6 text-lg font-bold">上次傳到一半就停了，有些內容還沒有。再選一次同一個檔案就好。</p>}
      <input
        ref={picker}
        type="file"
        multiple
        accept=".json,.mp3,.zip,application/json,audio/mpeg,application/zip"
        aria-label="單字檔和音檔"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => void choose(event)}
      />
      <Button
        variant={isMain ? 'default' : 'outline'}
        className="h-auto min-h-20 w-full flex-col gap-1 py-3 text-lg sm:w-80"
        disabled={opening || uploading}
        onClick={() => picker.current?.click()}
      >
        <span className="flex items-center gap-2">
          <UploadIcon aria-hidden className="size-5" />
          {opening ? '讀取中' : uploading ? '上傳中' : '選擇檔案'}
        </span>
        {!opening && !uploading && (
          <span className="flex flex-wrap justify-center gap-x-4 text-base font-normal tabular-nums">
            {acceptedNames.map((name) => (
              <span key={name}>{name}</span>
            ))}
          </span>
        )}
      </Button>
      {run && (
        <section ref={result} className="mt-8 scroll-my-6" aria-label="上傳結果">
          {uploading && <progress className="book-progress mb-3" aria-label="上傳進度" max={Math.max(run.total, 1)} value={run.finished} />}
          <div role="status">
            {uploading ? (
              <p className="flex flex-wrap justify-between gap-x-4">
                <strong>先不要離開這個畫面</strong>
                <span className="tabular-nums">
                  {run.finished} / {run.total} 個
                </span>
              </p>
            ) : (
              <IconLine Icon={hasSaved(run) ? CircleCheck : TriangleAlert} className="text-lg">
                {describe(run)}
              </IconLine>
            )}
          </div>
          {run.ending === 'unrecorded' && <p role="alert" className="mt-3 text-lg font-bold">最後一步沒有連上網路。請再選一次同一個檔案。</p>}
          {!uploading && run.isUpdate && run.words > 0 && <p className="mt-3 text-lg font-bold">學習紀錄和設定都沒有變。</p>}
          {!uploading && isFirstImport && run.words === 0 && run.audio + run.unchanged > 0 && (
            <p className="mt-3 text-lg font-bold">還缺單字檔，傳完才能開始學。請再選一次單字檔。</p>
          )}
          {!uploading && run.isUpdate && run.origins > 0 && (
            <div className="mt-5">
              <h2 className="text-lg font-bold">最近的單字檔加了什麼</h2>
              <ContentNews className="mt-2" />
            </div>
          )}
          {!uploading && run.words > 0 && (
            <Button asChild className="mt-5 h-14 w-full text-lg sm:w-56">
              <Link to="/">看今天要學什麼</Link>
            </Button>
          )}
          {run.failures.length > 0 && !uploading && (
            <div role="alert" className="mt-6">
              <h2 className="text-xl font-bold">{run.failures.length} 個檔案沒有傳成功</h2>
              <FileList items={run.failures.map(({ upload, message }) => `${upload.file.name}：${message}`)} />
              <Button variant="outline" className="mt-4 h-12 text-base" onClick={() => void start(run.failures.map(({ upload }) => upload))}>
                重試這些檔案
              </Button>
            </div>
          )}
          {run.ignored.length > 0 && (
            <div className="mt-6">
              <h2 className="text-xl font-bold">{run.ignored.length} 個檔案沒有使用</h2>
              <p className="mt-2">檔名要是三位數編號的 .mp3、.json，或包含這些檔案的 .zip。</p>
              <FileList items={run.ignored} />
            </div>
          )}
        </section>
      )}
    </>
  )
}

async function recordFinished() {
  for (let attempt = 1; attempt <= recordAttempts; attempt += 1) {
    if (attempt > 1) await new Promise((resolve) => setTimeout(resolve, recordAgainAfterMs))
    try {
      await api('/imports/finished', 'POST')
      return true
    } catch {
      continue
    }
  }
  return false
}

function FileList({ items }: { items: string[] }) {
  return (
    <ul className="mt-2 space-y-1 break-words">
      {items.slice(0, maxListedFiles).map((item) => (
        <li key={item}>{item}</li>
      ))}
      {items.length > maxListedFiles && <li>還有 {items.length - maxListedFiles} 個</li>}
    </ul>
  )
}

function contentFigures(words: number, tracks: number, glosses: number) {
  return [{ count: words, name: '單字' }, { count: tracks, name: '音檔' }, ...(glosses > 0 ? [{ count: glosses, name: '常用字的意思' }] : [])]
}

function describeContent(words: number, tracks: number, glosses: number) {
  return [`${words} 個單字`, `${tracks} 個音檔`, glosses > 0 && `${glosses} 個常用字的意思`].filter(Boolean).join('、')
}

function hasSaved(run: Run) {
  return run.finished > run.failures.length
}

function describe(run: Run) {
  const exercises = run.sentences + run.patterns + run.collocations + run.wordForms + run.nearSynonyms
  const saved = [
    run.words > 0 && `${run.words} 個單字`,
    run.readings > 0 && `${run.readings} 篇短文`,
    run.affixes > 0 && `${run.affixes} 個字首字根`,
    run.guides > 0 && `${run.guides} 篇說明`,
    exercises > 0 && `${exercises} 個練習用的句子和題目`,
    run.mixUps + run.origins + run.usageNotes + run.frequencies > 0 && '單字的說明',
    run.glosses > 0 && `${run.glosses} 個常用字的意思`,
    run.audio > 0 && `${run.audio} 個音檔`,
  ].filter(Boolean)
  const sentences = [
    saved.length > 0 && `傳好了：${saved.join('、')}。`,
    run.unchanged > 0 && `${run.unchanged} 個音檔沒有變動，已略過。`,
  ].filter(Boolean)
  return sentences.join('') || '沒有匯入任何內容。'
}
