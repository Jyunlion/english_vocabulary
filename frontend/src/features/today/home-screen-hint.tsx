import { Ellipsis, EllipsisVertical, Share, SquarePlus, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { dismissHomeScreenHint, isApplePhone, useHomeScreenHint } from '@/lib/home-screen'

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
          <span aria-hidden className="grid size-10 shrink-0 place-items-center border">
            <Icon className="size-5" />
          </span>
          {name}
        </li>
      ))}
    </ol>
  )
}

export function HomeScreenHint() {
  const { isWanted, prompt } = useHomeScreenHint()
  if (!isWanted) return null
  return (
    <section>
      <h2 className="text-xl font-bold">放到手機主畫面</h2>
      {!prompt && (
        <div className="mt-4">
          <Steps />
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        {prompt && (
          <Button variant="outline" className="h-12 text-base" onClick={() => void prompt.prompt().then(dismissHomeScreenHint)}>
            加到主畫面
          </Button>
        )}
        <Button variant={prompt ? 'ghost' : 'outline'} className="h-12 text-base" onClick={dismissHomeScreenHint}>
          不用了
        </Button>
      </div>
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
