import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { DatabaseBackup, LogOut, MonitorSmartphone, Settings } from 'lucide-react'
import { AutoPlayToggle } from '@/components/auto-play-toggle'
import { ReviewStyleSelect } from '@/components/review-style-select'
import { RowLink } from '@/components/row-link'
import { TextSizeSelect } from '@/components/text-size-select'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { forgetDeviceBackup } from '@/lib/device-backup'
import { cn } from '@/lib/utils'
import { DailyReminder, preferencesId } from './daily-reminder'
import { HomeScreenSteps } from './home-screen-hint'
import { settingRow } from './setting-row'
import { TileFold } from './tiles'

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
    <TileFold id={preferencesId} Icon={Settings} title="提醒、備份與設定">
      <div className="divide-y border-y">
        <TextSizeSelect className={settingRow} />
        <AutoPlayToggle className={cn(settingRow, 'w-full flex-row-reverse flex-nowrap leading-snug')} />
        <ReviewStyleSelect className={settingRow} />
        <DailyReminder />
        <HomeScreenSteps />
        <RowLink to="/import" Icon={DatabaseBackup} className="border-b-0">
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
    </TileFold>
  )
}
