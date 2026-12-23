import { Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Clip } from '@/lib/book'
import type { ClipPlayer } from '@/lib/use-clip-player'

export function SoundPrompt({ player, track, clip, onShowWord }: { player: ClipPlayer; track: number; clip: Clip; onShowWord?: () => void }) {
  return (
    <div className="grid place-items-center gap-5 py-6">
      <Button variant="outline" className="size-28 rounded-full" aria-label="再聽一次" onClick={() => void player.play(track, clip)}>
        <Volume2 className="size-12" />
      </Button>
      <p className="text-lg">聽到的是哪個字？什麼意思？</p>
      {onShowWord && (
        <Button variant="ghost" className="h-11 text-base underline underline-offset-4" onClick={onShowWord}>
          現在不方便聽，直接看單字
        </Button>
      )}
    </div>
  )
}
