import { Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Clip } from '@/lib/book'
import { clipKey, type ClipPlayer } from '@/lib/use-clip-player'
import { cn } from '@/lib/utils'

type Props = { player: ClipPlayer; track: number; clip: Clip | null; label: string; className?: string; onPlay?: () => void }

export function PlayButton({ player, track, clip, label, className, onPlay }: Props) {
  if (!clip) return null
  const active = player.playing === clipKey(track, clip)
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn('size-11 rounded-full hover:bg-foreground/10', active && 'bg-foreground/10', className)}
      aria-label={label}
      onClick={(event) => {
        const clickedWithPointer = event.detail > 0
        if (clickedWithPointer) event.currentTarget.blur()
        if (active) player.stop()
        else {
          onPlay?.()
          void player.play(track, clip)
        }
      }}
    >
      <Volume2 className="size-5" />
    </Button>
  )
}
