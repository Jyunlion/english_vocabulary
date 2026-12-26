import { recordProblem } from '@/lib/problems'

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const unreachable = 0
const disconnectedText = '連不上伺服器，請檢查網路後再試一次。'
const noAnswerText = '伺服器沒有正常回應，請稍後再試一次。'

export function isUnreachable(error: unknown) {
  return error instanceof ApiError && (error.status === unreachable || error.status >= 500)
}

export const signedOutEvent = 'signed-out'

export async function api<T = void>(path: string, method = 'GET', body?: unknown, day?: string): Promise<T> {
  const isFile = body instanceof Blob
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: { ...(body !== undefined && !isFile && { 'Content-Type': 'application/json' }), ...(day && { 'Study-Day': day }) },
      body: body === undefined || isFile ? body : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(unreachable, disconnectedText)
  }
  if (!response.ok) {
    const detail = await readDetail(response)
    if (detail === undefined) {
      recordProblem(`${method} ${path} 回應 ${response.status}`, noAnswerText)
      throw new ApiError(unreachable, noAnswerText)
    }
    if (response.status === 401 && path !== '/session') {
      window.dispatchEvent(new Event(signedOutEvent))
    }
    if (response.status !== 401) recordProblem(`${method} ${path} 回應 ${response.status}`, detail)
    throw new ApiError(response.status, detail)
  }
  if (response.status === 204) return undefined as T
  try {
    return (await response.json()) as T
  } catch {
    throw new ApiError(unreachable, disconnectedText)
  }
}

async function readDetail(response: Response) {
  if (!response.headers.get('Content-Type')?.startsWith('application/problem+json')) return undefined
  try {
    const problem = (await response.json()) as { detail?: string }
    return problem.detail ?? noAnswerText
  } catch {
    return undefined
  }
}
