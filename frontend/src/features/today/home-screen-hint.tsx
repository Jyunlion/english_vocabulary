import { Ellipsis, EllipsisVertical, Share, SquarePlus, X, type LucideIcon } from 'lucide-react'
import { FoldSummary } from '@/components/fold-summary'
import { Button } from '@/components/ui/button'
import { dismissHomeScreenHint, isApplePhone, useHomeScreenHint } from '@/lib/home-screen'
import { DismissButton, TileButton, TileFold } from './tiles'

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
  const { isWanted, prompt } = useHomeScreenHint()
  if (!isWanted) return null
  if (prompt) {
    return (
      <TileButton
        Icon={SquarePlus}
        onClick={() => void prompt.prompt().then(dismissHomeScreenHint)}
        dismiss={
          <Button variant="ghost" className="absolute inset-y-0 right-0 h-auto w-11" aria-label="不用放到主畫面" onClick={dismissHomeScreenHint}>
            <X aria-hidden className="size-5" />
          </Button>
        }
      >
        加到手機主畫面
      </TileButton>
    )
  }
  return (
    <TileFold Icon={SquarePlus} title="放到手機主畫面">
      <Steps />
      <DismissButton onClick={dismissHomeScreenHint}>不用放到主畫面</DismissButton>
    </TileFold>
  )
}

export function HomeScreenSteps() {
  const { isTurnedDown } = useHomeScreenHint()
  if (!isTurnedDown) return null
  return (
    <details>
      <FoldSummary className="min-h-14">
        怎麼放到手機主畫面
      </FoldSummary>
      <div className="pt-1 pb-4">
        <Steps />
      </div>
    </details>
  )
}
