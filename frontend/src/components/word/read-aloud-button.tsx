import { Square, Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { canReadAloud, useReadAloud } from '@/lib/use-read-aloud'

type Props = { text: string; within?: string[]; label?: string; rate?: number; isIconOnly?: boolean; onStart?: () => void }

export function ReadAloudButton({ text, within = [text], label = '聽這一句', rate, isIconOnly = false, onStart }: Props) {
  const { read, stop, reading, failed } = useReadAloud()
  if (!canReadAloud) return null
  return (
    <div>
      <Button
        variant="ghost"
        size={isIconOnly ? 'icon' : 'default'}
        className={isIconOnly ? 'size-11 rounded-full hover:bg-foreground/10' : '-ml-3 h-11 text-base'}
        aria-label={isIconOnly ? (reading === null ? label : '停止') : undefined}
        onClick={() => {
          if (reading !== null) return stop()
          onStart?.()
          read(within, within.indexOf(text), undefined, rate)
        }}
      >
        {isIconOnly && reading !== null ? <Square aria-hidden className="size-5" fill="currentColor" /> : <Volume2 aria-hidden className="size-5" />}
        {!isIconOnly && (reading === null ? label : '停止')}
      </Button>
      {failed && <p role="alert">這台裝置念不出英文。</p>}
    </div>
  )
}
