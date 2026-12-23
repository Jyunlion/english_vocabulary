export type Problem = { at: string; page: string; what: string; times: number }

const storageKey = 'problems'
const maxProblems = 30
const maxLength = 300

export function recordProblem(kind: string, cause: unknown) {
  const what = `${kind}：${describe(cause)}`.slice(0, maxLength)
  const page = window.location.pathname
  const at = new Date().toISOString()
  const earlier = recordedProblems()
  const last = earlier.at(-1)
  const isRepeated = last?.what === what && last.page === page
  const next = isRepeated ? [...earlier.slice(0, -1), { ...last, at, times: last.times + 1 }] : [...earlier, { at, page, what, times: 1 }]
  try {
    localStorage.setItem(storageKey, JSON.stringify(next.slice(-maxProblems)))
  } catch {
    return
  }
}

export function recordedProblems(): Problem[] {
  try {
    const kept = JSON.parse(localStorage.getItem(storageKey) ?? '[]') as Problem[]
    return Array.isArray(kept) ? kept : []
  } catch {
    return []
  }
}

export function listenForProblems() {
  window.addEventListener('error', ({ error, message }) => recordProblem('程式錯誤', error ?? message))
  window.addEventListener('unhandledrejection', ({ reason }) => recordProblem('沒有處理的錯誤', reason))
}

export function problemReport(waiting: number) {
  const isHomeScreen = window.matchMedia?.('(display-mode: standalone)').matches ?? false
  const surroundings = [
    `時間：${new Date().toISOString()}`,
    `裝置：${navigator.userAgent}`,
    `畫面：${window.innerWidth}×${window.innerHeight}，${isHomeScreen ? '從主畫面打開' : '用瀏覽器打開'}`,
    `版本：${buildName()}`,
    `網路：${navigator.onLine ? '有' : '沒有'}，還沒送出的紀錄 ${waiting} 筆`,
  ]
  const problems = recordedProblems().map(({ at, page, what, times }) => `${at} ${page} ${what}${times > 1 ? `（${times} 次）` : ''}`)
  return [...surroundings, '', ...(problems.length > 0 ? problems : ['沒有記到問題。'])].join('\n')
}

function buildName() {
  const source = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src
  return source?.split('/').at(-1) ?? '不明'
}

function describe(cause: unknown) {
  if (!(cause instanceof Error)) return String(cause)
  const place = cause.stack?.split('\n').find((line) => /:\d+:\d+/.test(line))?.trim()
  return [`${cause.name} ${cause.message}`, place].filter(Boolean).join(' ')
}
