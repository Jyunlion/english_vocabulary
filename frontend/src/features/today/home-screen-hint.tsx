import { Button } from '@/components/ui/button'
import { dismissHomeScreenHint, isApplePhone, useHomeScreenHint } from '@/lib/home-screen'

function describeSteps() {
  return isApplePhone()
    ? '在 Safari 按分享（找不到時先按「⋯」），往下找「加入主畫面」。從新的圖示打開時，可能要再輸入一次密碼。'
    : '按瀏覽器的「⋮」選單，選「加到主畫面」或「安裝應用程式」。'
}

export function HomeScreenHint() {
  const { isWanted, prompt } = useHomeScreenHint()
  if (!isWanted) return null
  return (
    <section>
      <h2 className="text-xl font-bold">放到手機主畫面，每天點一下就開</h2>
      {!prompt && (
        <p className="mt-3">{describeSteps()}</p>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        {prompt && (
          <Button variant="outline" className="h-12 text-base" onClick={() => void prompt.prompt().then(dismissHomeScreenHint)}>
            加到主畫面
          </Button>
        )}
        <Button variant={prompt ? 'ghost' : 'outline'} className="h-12 text-base" onClick={dismissHomeScreenHint}>
          不用了，收起來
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
      <p className="pb-2">{describeSteps()}</p>
    </details>
  )
}
