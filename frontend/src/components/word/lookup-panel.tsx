import { useEffect, useEffectEvent, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { showTappedAbove } from '@/lib/last-tapped'
import { useCloseOnBack } from '@/lib/use-close-on-back'
import { useCloseOnEscape } from '@/lib/use-close-on-escape'

const loadingMs = 1500

export function LookupPanel({ text, onClose, children }: { text: string; onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLElement>(null)
  const close = useEffectEvent(onClose)
  useCloseOnBack(onClose)
  useCloseOnEscape(onClose)
  useEffect(() => {
    function closeFromOutside({ target }: PointerEvent) {
      if (!(target instanceof Element) || panel.current?.contains(target) || target.closest('button, a')) return
      close()
    }
    document.addEventListener('pointerup', closeFromOutside)
    return () => document.removeEventListener('pointerup', closeFromOutside)
  }, [])
  useEffect(() => {
    const shown = panel.current
    if (!shown) return
    const growing = new ResizeObserver(() => showTappedAbove(shown))
    growing.observe(shown)
    const loaded = window.setTimeout(() => growing.disconnect(), loadingMs)
    return () => {
      window.clearTimeout(loaded)
      growing.disconnect()
    }
  }, [text])
  return (
    <section
      ref={panel}
      aria-label={`查「${text}」`}
      className="fixed inset-x-0 bottom-0 z-40 max-h-[55dvh] overflow-y-auto border-t-4 border-foreground bg-background pb-[env(safe-area-inset-bottom)]"
    >
      <div className="lookup-column mx-auto max-w-2xl px-5">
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
