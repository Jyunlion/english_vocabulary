import { useState } from 'react'
import { RevealButton } from '@/components/reveal-button'

export function TranslationOnDemand({ children }: { children: string }) {
  const [isShown, setIsShown] = useState(false)
  if (isShown) return <p className="mt-3 text-lg">{children}</p>
  return (
    <RevealButton className="mt-1 self-start" onClick={() => setIsShown(true)}>
      看句子的中文
    </RevealButton>
  )
}
