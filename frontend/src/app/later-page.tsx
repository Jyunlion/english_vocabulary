import { Suspense, use, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { CloudOff, RotateCw, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router'
import { Waiting } from '@/components/query-state'
import { StateField, stateButton } from '@/components/state-field'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { reloadOnce } from '@/lib/new-version'
import { useReconnect } from '@/lib/use-reconnect'
import { followLaterPages, laterPages, shortWait, tryAgain, type PageName } from './load-later-pages'

export function LaterPage({ name }: { name: PageName }) {
  const pages = useSyncExternalStore(followLaterPages, laterPages)
  if (pages === 'missing') return <MissingPages />
  if (!pages) {
    use(shortWait())
    return <PageWaiting frame={<div className="min-h-80 bg-field" />} />
  }
  const Page = pages[name]
  return <Page />
}

export function LaterPages({ children }: { children: ReactNode }) {
  return <Suspense fallback={<PageWaiting />}>{children}</Suspense>
}

function PageWaiting({ frame }: { frame?: ReactNode }) {
  return <Waiting frame={frame} onLoadAgain={() => window.location.reload()} />
}

function MissingPages() {
  const [state, setState] = useState<'checking' | 'unreachable' | 'broken'>('checking')
  useReconnect(state === 'unreachable', tryAgain)
  useEffect(() => {
    let isShown = true
    api('/health').then(
      () => isShown && !reloadOnce() && setState('broken'),
      () => isShown && setState('unreachable'),
    )
    return () => {
      isShown = false
    }
  }, [])

  if (state === 'checking') return <PageWaiting />
  const isUnreachable = state === 'unreachable'
  return (
    <StateField
      role="alert"
      Icon={isUnreachable ? CloudOff : TriangleAlert}
      className="pt-[max(2rem,env(safe-area-inset-top))]"
      title={isUnreachable ? '現在連不上網站，連上後會自動載入' : '這一頁打不開，評分過的單字都還在'}
    >
      <div className="flex flex-wrap gap-3">
        {!isUnreachable && (
          <Button className={stateButton} onClick={() => window.location.reload()}>
            <RotateCw aria-hidden className="size-5" />
            再試一次
          </Button>
        )}
        <Button asChild variant="outline" className={stateButton}>
          <Link to="/">回到今天</Link>
        </Button>
      </div>
    </StateField>
  )
}
