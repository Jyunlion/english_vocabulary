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
