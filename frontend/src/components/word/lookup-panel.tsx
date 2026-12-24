import { useEffect, useEffectEvent, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useCloseOnBack } from '@/lib/use-close-on-back'

export function LookupPanel({ text, onClose, children }: { text: string; onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLElement>(null)
  const close = useEffectEvent(onClose)
  useCloseOnBack(onClose)
  useEffect(() => {
    function closeFromOutside({ target }: PointerEvent) {
      if (!(target instanceof Element) || panel.current?.contains(target) || target.closest('button, a')) return
      close()
    }
    document.addEventListener('pointerup', closeFromOutside)
    return () => document.removeEventListener('pointerup', closeFromOutside)
  }, [])
  return (
    <section
      ref={panel}
      aria-label={`查「${text}」`}
      className="fixed inset-x-0 bottom-0 z-10 max-h-[55dvh] overflow-y-auto border-t-4 border-foreground bg-background pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto max-w-2xl px-5">
        <div className="sticky top-0 flex items-center justify-between bg-background pt-2">
          <h2 lang="en" className="min-w-0 text-lg font-bold wrap-anywhere">
            {text}
          </h2>
          <Button variant="ghost" size="icon" className="-mr-3 size-11" aria-label="關閉" onClick={onClose}>
            <X className="size-5" />
          </Button>
        </div>
        {children}
      </div>
    </section>
  )
}
