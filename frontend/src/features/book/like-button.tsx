import { Heart } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLikeReading, type Reading } from './api'

export function LikeButton({ reading: { id, liked = false } }: { reading: Reading }) {
  const like = useLikeReading()
  return (
    <Button variant="outline" className="h-12 text-base" aria-pressed={liked} onClick={() => like(id, !liked)}>
      <Heart aria-hidden className="size-5" fill={liked ? 'currentColor' : 'none'} />
      喜歡這篇
    </Button>
  )
}
