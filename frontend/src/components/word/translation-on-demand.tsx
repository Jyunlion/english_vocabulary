import { useState } from 'react'
import { Button } from '@/components/ui/button'

export function TranslationOnDemand({ children }: { children: string }) {
  const [isShown, setIsShown] = useState(false)
  if (isShown) return <p className="mt-3 text-lg">{children}</p>
  return (
    <Button variant="ghost" className="mt-1 -ml-4 h-11 text-base text-muted-foreground" onClick={() => setIsShown(true)}>
      看句子的中文
    </Button>
  )
}
