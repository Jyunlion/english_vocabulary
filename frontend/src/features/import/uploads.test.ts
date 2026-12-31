import { afterEach, expect, test, vi } from 'vitest'
import { runUploads, sortFiles, type Outcome, type Upload } from './uploads'

afterEach(() => vi.unstubAllGlobals())

function file(name: string, content = 'ID3') {
  return new File([content], name)
}

async function outcomes(uploads: Upload[], hashes = new Map<number, string>(), signal = new AbortController().signal) {
  const results: Record<string, Outcome> = {}
  await runUploads(uploads, hashes, signal, (upload, outcome) => {
    results[upload.file.name] = outcome
  })
  return results
}

test('word files go first and unknown names are set aside', () => {
  const { uploads, ignored } = sortFiles([file('012.mp3'), file('cover.mp3'), file('01.json')])
  expect(uploads.map((upload) => [upload.file.name, upload.kind])).toEqual([
    ['01.json', 'words'],
    ['012.mp3', 'audio'],
  ])
  expect(uploads[1]).toMatchObject({ track: 12 })
  expect(ignored.map(({ name }) => name)).toEqual(['cover.mp3'])
})

test('unchanged audio is skipped and a failure does not stop the rest', async () => {
  const requests: string[] = []
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    requests.push(`${init.method} ${url}`)
    if (url === '/api/audio/2') return new Response(JSON.stringify({ detail: '這個檔案不是 MP3 音檔。' }), { status: 422, headers: { 'Content-Type': 'application/problem+json' } })
    return url === '/api/imports' ? Response.json({ wordCount: 4, readingCount: 1, affixCount: 0, guideCount: 0, sentenceCount: 0, patternCount: 0, collocationCount: 0, wordFormCount: 0, nearSynonymCount: 0, mixUpCount: 0, originCount: 0, usageNoteCount: 0, glossCount: 0, frequencyCount: 0 }) : new Response(null, { status: 204 })
  })
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('ID3 same'))
  const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
  const { uploads } = sortFiles([file('001.mp3', 'ID3 same'), file('002.mp3'), file('003.mp3'), file('a.json', '{}')])

  expect(await outcomes(uploads, new Map([[1, hash]]))).toEqual({
    '001.mp3': { status: 'unchanged' },
    '002.mp3': { status: 'failed', message: '這個檔案不是 MP3 音檔。' },
    '003.mp3': { status: 'saved', wordCount: 0, readingCount: 0, affixCount: 0, guideCount: 0, sentenceCount: 0, patternCount: 0, collocationCount: 0, wordFormCount: 0, nearSynonymCount: 0, mixUpCount: 0, originCount: 0, usageNoteCount: 0, glossCount: 0, frequencyCount: 0 },
    'a.json': { status: 'saved', wordCount: 4, readingCount: 1, affixCount: 0, guideCount: 0, sentenceCount: 0, patternCount: 0, collocationCount: 0, wordFormCount: 0, nearSynonymCount: 0, mixUpCount: 0, originCount: 0, usageNoteCount: 0, glossCount: 0, frequencyCount: 0 },
  })
  expect(requests).not.toContain('PUT /api/audio/1')
})

test('a progress backup chosen as a word file points to restoring instead', async () => {
  const fetched = vi.fn()
  vi.stubGlobal('fetch', fetched)
  const { uploads } = sortFiles([file('progress.json', JSON.stringify({ createdAt: '2026-03-09T04:00:00Z', cards: [] }))])
  expect(await outcomes(uploads)).toEqual({ 'progress.json': { status: 'failed', message: '這是學習進度的備份檔，請改到「換回以前的進度」選。' } })
  expect(fetched).not.toHaveBeenCalled()
})

test('leaving the page stops the remaining uploads', async () => {
  const controller = new AbortController()
  const fetched = vi.fn(async () => {
    controller.abort()
    return new Response(null, { status: 204 })
  })
  vi.stubGlobal('fetch', fetched)
  const { uploads } = sortFiles(Array.from({ length: 10 }, (_, index) => file(`00${index}.mp3`)))
  expect(await outcomes(uploads, new Map(), controller.signal)).toEqual({})
  expect(fetched.mock.calls.length).toBeLessThan(10)
})
