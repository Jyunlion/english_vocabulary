import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Link } from 'react-router'
import { AutoPlayToggle } from '@/components/auto-play-toggle'
import { ReviewSentencesToggle } from '@/components/review-sentences-toggle'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { forgetDeviceBackup } from '@/lib/device-backup'
import { DailyReminder } from './daily-reminder'
import { HomeScreenSteps } from './home-screen-hint'

export function Preferences({ onSignedOut }: { onSignedOut: () => void }) {
  const signOut = useMutation({
    mutationFn: () => api('/session', 'DELETE'),
    onSuccess: () => {
      void forgetDeviceBackup()
      onSignedOut()
    },
  })
  const [askingOthers, setAskingOthers] = useState(false)
  const signOutOthers = useMutation({ mutationFn: () => api('/sessions/others', 'DELETE'), onSettled: () => setAskingOthers(false) })
  const error = signOut.error ?? signOutOthers.error
  return (
    <section className="border-t pt-6">
      <div className="mb-4">
        <AutoPlayToggle />
        <ReviewSentencesToggle />
      </div>
      <DailyReminder />
      <HomeScreenSteps />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="-ml-4 flex flex-wrap sm:ml-0">
          <Button asChild variant="ghost" className="h-11 text-base">
            <Link to="/import">匯入與備份</Link>
          </Button>
          <Button variant="ghost" className="h-11 text-base" disabled={signOut.isPending} onClick={() => signOut.mutate()}>
            登出
          </Button>
          <Button variant="ghost" className="h-11 text-base" aria-expanded={askingOthers} onClick={() => setAskingOthers(true)}>
            登出其他裝置
          </Button>
        </div>
      </div>
      {askingOthers && (
        <div className="mt-3">
          <p>其他手機和電腦要重新輸入密碼才能用。這台不受影響。</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Button className="h-12 text-base" disabled={signOutOthers.isPending} onClick={() => signOutOthers.mutate()}>
              確定登出其他裝置
            </Button>
            <Button variant="outline" className="h-12 text-base" disabled={signOutOthers.isPending} onClick={() => setAskingOthers(false)}>
              取消
            </Button>
          </div>
        </div>
      )}
      {signOutOthers.isSuccess && !askingOthers && (
        <p role="status" className="mt-3">
          其他裝置都已登出。
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-destructive">
          {error.message}
        </p>
      )}
    </section>
  )
}
