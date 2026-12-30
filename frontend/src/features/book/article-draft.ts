const storageKey = 'article-draft'

export type ArticleDraft = { title: string; text: string }

export function keepArticleDraft(draft: ArticleDraft) {
  try {
    if (draft.title === '' && draft.text === '') localStorage.removeItem(storageKey)
    else localStorage.setItem(storageKey, JSON.stringify(draft))
  } catch {
    localStorage.removeItem(storageKey)
  }
}

export function keptArticleDraft(): ArticleDraft | null {
  try {
    return JSON.parse(localStorage.getItem(storageKey) ?? 'null') as ArticleDraft | null
  } catch {
    return null
  }
}

const longestHeading = 100
const notHeading = /[.,;:，。]$|^(dear|hi|hello|hey)\b|^\w+: /i

export function withPasted(draft: ArticleDraft, pasted: string): ArticleDraft {
  const text = pasted.replaceAll('\r\n', '\n').trim()
  const [heading, rest] = /^([^\n]+)\n[^\S\n]*\n+([\s\S]+)$/.exec(text)?.slice(1).map((piece) => piece.trim()) ?? []
  const isHeading = draft.title.trim() === '' && heading && heading.length <= longestHeading && /[a-z]/i.test(heading) && !notHeading.test(heading)
  return isHeading ? { title: heading, text: rest } : { title: draft.title, text }
}

type Shared = { title: string; text: string; url: string }

const sharedCacheName = 'shared-article'

export async function takeSharedArticle(): Promise<ArticleDraft | null> {
  if (!('caches' in window)) return null
  const response = await caches.match('/', { cacheName: sharedCacheName })
  if (!response) return null
  const shared = (await response.json()) as Shared
  await caches.delete(sharedCacheName)
  return articleFrom(shared)
}

export function articleFrom({ title, text }: Shared): ArticleDraft {
  const withoutLinks = text.replaceAll(/https?:\/\/\S+/g, '').trim()
  const quoted = /^["“]([\s\S]*)["”]$/.exec(withoutLinks)
  const body = (quoted?.[1] ?? withoutLinks).trim()
  return { title: title.trim(), text: body === title.trim() ? '' : body }
}

export function withShared(draft: ArticleDraft, shared: ArticleDraft): ArticleDraft {
  if (shared.text === '') return draft
  const isEmpty = draft.text.trim() === ''
  return { title: draft.title || (isEmpty ? shared.title : ''), text: isEmpty ? shared.text : `${draft.text.trimEnd()}\n\n${shared.text}` }
}
