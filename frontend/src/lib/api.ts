import { recordProblem } from '@/lib/problems'

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export function isUnreachable(error: unknown) {
  return error instanceof ApiError && error.status === 0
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
    throw new ApiError(0, '連不上伺服器，請檢查網路後再試一次。')
  }
  if (!response.ok) {
    const detail = await readDetail(response)
    if (response.status === 401 && path !== '/session') {
      window.dispatchEvent(new Event(signedOutEvent))
    }
    if (response.status !== 401) recordProblem(`${method} ${path} 回應 ${response.status}`, detail)
    throw new ApiError(response.status, detail)
  }
  return (response.status === 204 ? undefined : await response.json()) as T
}

async function readDetail(response: Response) {
  const fallback = '伺服器沒有正常回應，請稍後再試一次。'
  try {
    const problem = (await response.json()) as { detail?: string }
    return problem.detail ?? fallback
  } catch {
    return fallback
  }
}
