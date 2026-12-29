import { Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Clip } from '@/lib/book'
import type { ClipPlayer } from '@/lib/use-clip-player'
import { cn } from '@/lib/utils'

export function SoundPrompt({ player, track, clip, onShowWord, isLarge = false }: { player: ClipPlayer; track: number; clip: Clip; onShowWord?: () => void; isLarge?: boolean }) {
  return (
    <div className={cn('grid place-items-center gap-5 py-6', isLarge && 'sideways:gap-2 sideways:py-0')}>
      <Button variant="outline" className={cn('size-28 rounded-full', isLarge && 'size-[min(11rem,24dvh)]')} aria-label="再聽一次" onClick={() => void player.play(track, clip)}>
        <Volume2 className={cn('size-12', isLarge && 'size-1/2')} />
      </Button>
      <p className={cn('text-lg', isLarge && 'text-center text-balance')}>聽到的是哪個字？什麼意思？</p>
      {onShowWord && (
        <Button variant="ghost" className="h-11 text-base underline underline-offset-4" onClick={onShowWord}>
          今天不方便聽，改看單字
        </Button>
      )}
    </div>
  )
}
