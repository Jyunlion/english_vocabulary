import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { ChevronDown, DatabaseBackup, LogOut, MonitorSmartphone, Settings } from 'lucide-react'
import { AutoPlayToggle } from '@/components/auto-play-toggle'
import { ReviewStyleSelect } from '@/components/review-style-select'
import { RowLink } from '@/components/row-link'
import { TextSizeSelect } from '@/components/text-size-select'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { forgetDeviceBackup } from '@/lib/device-backup'
import { DailyReminder, preferencesId } from './daily-reminder'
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
    <details id={preferencesId} className="group border-b">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <Settings aria-hidden className="size-5 shrink-0" />
        <h2 className="flex-1 group-open:font-bold">提醒、字的大小、備份與設定</h2>
        <ChevronDown aria-hidden className="size-5 shrink-0 group-open:rotate-180" />
      </summary>
      <div className="pt-2 pb-6">
        <DailyReminder />
        <div className="mb-4">
          <TextSizeSelect />
          <AutoPlayToggle />
          <ReviewStyleSelect />
        </div>
        <HomeScreenSteps />
        <div className="border-t">
          <RowLink to="/import" Icon={DatabaseBackup}>
            匯入與備份
          </RowLink>
        </div>
        <div className="mt-3 -ml-3 flex flex-wrap">
          <Button variant="ghost" className="h-11 text-base" disabled={signOut.isPending} onClick={() => signOut.mutate()}>
            <LogOut aria-hidden className="size-5" />
            登出
          </Button>
          <Button variant="ghost" className="h-11 text-base" aria-expanded={askingOthers} onClick={() => setAskingOthers(true)}>
            <MonitorSmartphone aria-hidden className="size-5" />
            登出其他裝置
          </Button>
        </div>
        {askingOthers && (
          <div className="mt-3">
            <p>其他手機和電腦要重新輸入密碼。</p>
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
      </div>
    </details>
  )
}
