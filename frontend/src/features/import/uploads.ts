import { api, ApiError } from '@/lib/api'
import { readBackup } from '@/lib/backup-file'

export type Upload = { file: File; kind: 'words' } | { file: File; kind: 'audio'; track: number }
export type Outcome = { status: 'saved'; wordCount: number; readingCount: number; affixCount: number; guideCount: number; sentenceCount: number; patternCount: number; collocationCount: number; wordFormCount: number; nearSynonymCount: number; mixUpCount: number; originCount: number; usageNoteCount: number; glossCount: number; frequencyCount: number } | { status: 'unchanged' } | { status: 'failed'; message: string }

const parallelUploads = 6
const audioFileName = /^(\d{3})\.mp3$/i
const backupChosen = '這是學習進度的備份檔，請改到「換回以前的進度」選。'
const unreadableFile = '讀不到這個檔案，請重新選擇。'

export function sortFiles(files: File[]) {
  const words: Upload[] = []
  const audio: Upload[] = []
  const ignored: File[] = []
  for (const file of files) {
    const track = audioFileName.exec(file.name)?.[1]
    if (track) audio.push({ file, kind: 'audio', track: Number(track) })
    else if (/\.json$/i.test(file.name)) words.push({ file, kind: 'words' })
    else ignored.push(file)
  }
  return { uploads: [...words, ...audio], ignored }
}

export async function runUploads(
  uploads: Upload[],
  savedHashes: Map<number, string>,
  signal: AbortSignal,
  onOutcome: (upload: Upload, outcome: Outcome) => void,
) {
  const waiting = [...uploads]
  async function work() {
    while (!signal.aborted) {
      const upload = waiting.shift()
      if (!upload) return
      const outcome = await send(upload, savedHashes)
      if (!signal.aborted) onOutcome(upload, outcome)
    }
  }
  await Promise.all(Array.from({ length: parallelUploads }, work))
}

async function send(upload: Upload, savedHashes: Map<number, string>): Promise<Outcome> {
  try {
    const content = await upload.file.arrayBuffer()
    if (upload.kind === 'words') {
      if (await readBackup(upload.file)) return { status: 'failed', message: backupChosen }
      const { wordCount, readingCount, affixCount, guideCount, sentenceCount, patternCount, collocationCount, wordFormCount, nearSynonymCount, mixUpCount, originCount, usageNoteCount, glossCount, frequencyCount } = await api<{ wordCount: number; readingCount: number; affixCount: number; guideCount: number; sentenceCount: number; patternCount: number; collocationCount: number; wordFormCount: number; nearSynonymCount: number; mixUpCount: number; originCount: number; usageNoteCount: number; glossCount: number; frequencyCount: number }>('/imports', 'POST', new Blob([content]))
      return { status: 'saved', wordCount, readingCount, affixCount, guideCount, sentenceCount, patternCount, collocationCount, wordFormCount, nearSynonymCount, mixUpCount, originCount, usageNoteCount, glossCount, frequencyCount }
    }
    const savedHash = savedHashes.get(upload.track)
    if (savedHash && savedHash === (await sha256(content))) return { status: 'unchanged' }
    await api(`/audio/${upload.track}`, 'PUT', new Blob([content]))
    return { status: 'saved', wordCount: 0, readingCount: 0, affixCount: 0, guideCount: 0, sentenceCount: 0, patternCount: 0, collocationCount: 0, wordFormCount: 0, nearSynonymCount: 0, mixUpCount: 0, originCount: 0, usageNoteCount: 0, glossCount: 0, frequencyCount: 0 }
  } catch (error) {
    return { status: 'failed', message: error instanceof ApiError ? error.message : unreadableFile }
  }
}

async function sha256(content: ArrayBuffer) {
  if (!globalThis.crypto?.subtle) return undefined
  const digest = await crypto.subtle.digest('SHA-256', content)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}
