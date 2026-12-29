import { ChevronDown, Ellipsis, EllipsisVertical, Share, SquarePlus, X, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { dismissHomeScreenHint, isApplePhone, useHomeScreenHint } from '@/lib/home-screen'
import { cn } from '@/lib/utils'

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

const rowClass = 'flex min-h-14 w-full items-center gap-3 pr-12 text-left outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50'

export function HomeScreenHint() {
  const { isWanted, prompt } = useHomeScreenHint()
  if (!isWanted) return null
  return (
    <section className="relative border-b">
      {prompt ? (
        <button type="button" className={rowClass} onClick={() => void prompt.prompt().then(dismissHomeScreenHint)}>
          <SquarePlus aria-hidden className="size-5 shrink-0" />
          加到手機主畫面
        </button>
      ) : (
        <details className="group/steps">
          <summary className={cn(rowClass, 'cursor-pointer list-none')}>
            <SquarePlus aria-hidden className="size-5 shrink-0" />
            <h2 className="group-open/steps:font-bold">放到手機主畫面</h2>
            <ChevronDown aria-hidden className="-ml-1 size-5 shrink-0 group-open/steps:rotate-180" />
          </summary>
          <div className="pt-1 pb-5 pl-8">
            <Steps />
          </div>
        </details>
      )}
      <Button variant="ghost" className="absolute top-1 right-0 size-12" aria-label="不用放到主畫面" onClick={dismissHomeScreenHint}>
        <X aria-hidden className="size-5" />
      </Button>
    </section>
  )
}

export function HomeScreenSteps() {
  const { isTurnedDown } = useHomeScreenHint()
  if (!isTurnedDown) return null
  return (
    <details className="mb-4">
      <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        怎麼放到手機主畫面
      </summary>
      <div className="pt-1 pb-4">
        <Steps />
      </div>
    </details>
  )
}
