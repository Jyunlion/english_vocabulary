import { Component, type ReactNode } from 'react'
import { ProblemReport } from '@/components/problem-report'
import { Button } from '@/components/ui/button'
import { forgetRounds } from '@/lib/kept-today'
import { recordProblem } from '@/lib/problems'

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
      <main className="mx-auto max-w-2xl px-5 py-10">
        <h1 className="text-3xl font-bold">這個畫面出錯了</h1>
        <p role="alert" className="mt-3 text-lg">
          評分過的單字都還在，重新打開就能繼續。
        </p>
        <Button className="mt-6 mb-10 h-14 w-full text-lg sm:w-56" onClick={reopen}>
          重新打開
        </Button>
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
