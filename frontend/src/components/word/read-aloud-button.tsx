import { Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { canReadAloud, useReadAloud } from '@/lib/use-read-aloud'

type Props = { text: string; within?: string[]; label?: string; rate?: number; onStart?: () => void }

export function ReadAloudButton({ text, within = [text], label = '聽這一句', rate, onStart }: Props) {
  const { read, stop, reading, failed } = useReadAloud()
  if (!canReadAloud) return null
  return (
    <div>
      <Button
        variant="ghost"
        className="-ml-3 h-11 text-base"
        onClick={() => {
          if (reading !== null) return stop()
          onStart?.()
          read(within, within.indexOf(text), undefined, rate)
        }}
      >
        <Volume2 aria-hidden className="size-5" />
        {reading === null ? label : '停止'}
      </Button>
      {failed && <p role="alert">這台裝置念不出英文。</p>}
    </div>
  )
}
