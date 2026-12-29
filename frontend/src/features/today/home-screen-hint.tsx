import { Ellipsis, EllipsisVertical, Share, SquarePlus, type LucideIcon } from 'lucide-react'
import { dismissHomeScreenHint, isApplePhone, useHomeScreenHint } from '@/lib/home-screen'
import { cn } from '@/lib/utils'
import { NoteLine } from './note-line'
import { SettingFold, settingRow } from './setting-row'

const appleSteps: Step[] = [
  { Icon: Ellipsis, name: '先按「⋯」，沒有就跳過' },
  { Icon: Share, name: '分享' },
  { Icon: SquarePlus, name: '加入主畫面' },
]
const otherSteps: Step[] = [
  { Icon: EllipsisVertical, name: '瀏覽器選單' },
  { Icon: SquarePlus, name: '加到主畫面，或安裝應用程式' },
]

type Step = { Icon: LucideIcon; name: string }

function Steps() {
  return (
    <ol className="space-y-2">
      {(isApplePhone() ? appleSteps : otherSteps).map(({ Icon, name }, index) => (
        <li key={name} className="flex items-center gap-3">
          <span className="w-4 text-muted-foreground tabular-nums">{index + 1}</span>
          <Icon aria-hidden className="size-5 shrink-0" />
          {name}
        </li>
      ))}
    </ol>
  )
}

export function HomeScreenHint() {
  const { prompt } = useHomeScreenHint()
  const line = { Icon: SquarePlus, dismissLabel: '不用放到主畫面', onDismiss: dismissHomeScreenHint }
  if (prompt) return <NoteLine {...line} title="加到手機主畫面" onClick={() => void prompt.prompt().then(dismissHomeScreenHint)} />
  return (
    <NoteLine {...line} title="放到手機主畫面">
      <Steps />
    </NoteLine>
  )
}

export function HomeScreenSetting() {
  const { isWanted, isTurnedDown, prompt } = useHomeScreenHint()
  if (!isWanted && !isTurnedDown) return null
  if (prompt) {
    return (
      <button type="button" className={cn(settingRow, 'w-full text-left outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50')} onClick={() => void prompt.prompt()}>
        加到手機主畫面
        <SquarePlus aria-hidden className="size-5" />
      </button>
    )
  }
  return (
    <SettingFold title="放到手機主畫面" value="">
      <Steps />
    </SettingFold>
  )
}
