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
import { DailyReminder } from './daily-reminder'
import { HomeScreenSetting } from './home-screen-hint'
import { settingRow } from './setting-row'
import { TileFold } from './tiles'

type PreferencesProps = { isBackupOverdue: boolean; isHomeScreenHinted: boolean; onSignedOut: () => void }

export function Preferences({ isBackupOverdue, isHomeScreenHinted, onSignedOut }: PreferencesProps) {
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
    <TileFold Icon={Settings} title="字的大小與設定">
      <div className="border-t lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-14">
        <div className="divide-y">
          <TextSizeSelect className={settingRow} />
          <AutoPlayToggle className={cn(settingRow, 'w-full flex-row-reverse flex-nowrap leading-snug')} />
          <ReviewStyleSelect className="pt-3.5 pb-5" />
        </div>
        <div className="divide-y max-lg:border-t-2 max-lg:border-foreground">
          <DailyReminder />
          {!isHomeScreenHinted && <HomeScreenSetting />}
          <RowLink to="/import" Icon={DatabaseBackup} note={isBackupOverdue && '自己留一份學習進度'} className="border-b-0">
            匯入與備份
          </RowLink>
          <div className="-mx-3 flex flex-wrap pt-2">
            <Button variant="ghost" className="h-11 text-base" disabled={signOut.isPending} onClick={() => signOut.mutate()}>
              <LogOut aria-hidden className="size-5" />
              登出
            </Button>
            <Button variant="ghost" className="h-11 text-base" aria-expanded={askingOthers} onClick={() => setAskingOthers(true)}>
              <MonitorSmartphone aria-hidden className="size-5" />
              登出其他裝置
            </Button>
          </div>
        </div>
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
