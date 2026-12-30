import { Component, type ReactNode } from 'react'
import { TriangleAlert } from 'lucide-react'
import { ProblemReport } from '@/components/problem-report'
import { stateButton } from '@/components/state-field'
import { Button } from '@/components/ui/button'
import { heroClass } from '@/features/today/hero-class'
import { forgetRounds } from '@/lib/kept-today'
import { recordProblem } from '@/lib/problems'
import { fieldAtTop } from '@/lib/screen-top'
import { cn } from '@/lib/utils'

const reopenedKey = 'reopened-after-crash'

export class CrashScreen extends Component<{ children: ReactNode }, { crashed: boolean }> {
  state = { crashed: false }

  static getDerivedStateFromError() {
    return { crashed: true }
  }

  componentDidCatch(error: Error) {
    recordProblem('畫面出錯', error)
  }

  render() {
    if (!this.state.crashed) return this.props.children
    return (
      <main className="mx-auto max-w-2xl px-5">
        <section ref={fieldAtTop} className={cn(heroClass, 'mt-0! mb-8 pt-[max(2rem,env(safe-area-inset-top))] sm:mt-6! pb-8')}>
          <TriangleAlert aria-hidden className="mb-4 size-10" strokeWidth={1.75} />
          <h1 className="text-3xl font-bold">這個畫面出錯了</h1>
          <p role="alert" className="mt-3 text-lg">
            評分過的單字都還在，重新打開就能繼續。
          </p>
          <Button className={cn(stateButton, 'mt-6')} onClick={reopen}>
            重新打開
          </Button>
        </section>
        <ProblemReport />
      </main>
    )
  }
}

function reopen() {
  if (sessionStorage.getItem(reopenedKey)) forgetRounds()
  sessionStorage.setItem(reopenedKey, 'true')
  window.location.assign('/')
}
