import { Volume2 } from 'lucide-react'
import { LoadingIcon } from '@/components/loading-icon'
import { Button } from '@/components/ui/button'
import type { Clip } from '@/lib/book'
import { clipKey, type ClipPlayer } from '@/lib/use-clip-player'
import { cn } from '@/lib/utils'

type Props = { player: ClipPlayer; track: number; clip: Clip | null; label: string; className?: string; onPlay?: () => void }

export function PlayButton({ player, track, clip, label, className, onPlay }: Props) {
  if (!clip) return null
  const active = player.playing === clipKey(track, clip)
  const isLoading = active && player.loading
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn('size-11 rounded-full hover:bg-foreground/10', active && 'bg-foreground/10', className)}
      aria-label={label}
      aria-busy={isLoading}
      onClick={(event) => {
        const clickedWithPointer = event.detail > 0
        if (clickedWithPointer) event.currentTarget.blur()
        if (isLoading) return
        if (active) player.stop()
        else {
          onPlay?.()
          void player.play(track, clip)
        }
      }}
    >
      {isLoading ? <LoadingIcon icon={Volume2} className="size-5" /> : <Volume2 className="size-5" />}
    </Button>
  )
}
