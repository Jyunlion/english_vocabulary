import { useEffect, useEffectEvent, useRef, type CSSProperties, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui/button'
import { showTappedAbove } from '@/lib/last-tapped'
import { useCloseOnBack } from '@/lib/use-close-on-back'
import { useCloseOnEscape } from '@/lib/use-close-on-escape'
import { useLookupPlace } from '@/lib/lookup-place'
import { widestRunEms } from './headword-width'
import { cn } from '@/lib/utils'

const loadingMs = 1500

export function LookupPanel({ text, title = text, tappedForm, onClose, children }: { text: string; title?: string; tappedForm?: string; onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLElement>(null)
  const beside = useLookupPlace()
  const close = useEffectEvent(onClose)
  useCloseOnBack(onClose)
  useCloseOnEscape(onClose)
  useEffect(() => {
    function closeFromOutside({ target }: PointerEvent) {
      if (!(target instanceof Element) || panel.current?.contains(target) || beside?.contains(target) || target.closest('button, a')) return
      close()
    }
    document.addEventListener('pointerup', closeFromOutside)
    return () => document.removeEventListener('pointerup', closeFromOutside)
  }, [beside])
  useEffect(() => {
    const shown = panel.current
    if (!shown || beside) return
    const growing = new ResizeObserver(() => showTappedAbove(shown))
    growing.observe(shown)
    const loaded = window.setTimeout(() => growing.disconnect(), loadingMs)
    return () => {
      window.clearTimeout(loaded)
      growing.disconnect()
    }
  }, [text, beside])
  useEffect(() => {
    const shown = panel.current
    const opener = document.activeElement
    if (!shown || !(opener instanceof HTMLElement) || !beside?.parentElement?.contains(opener)) return
    shown.focus({ preventScroll: true })
    return () => {
      if (document.activeElement === document.body || shown.contains(document.activeElement)) opener.focus({ preventScroll: true })
    }
  }, [beside])
  const lookup = (
    <section
      ref={panel}
      tabIndex={-1}
      aria-label={`查「${text}」`}
      className={cn('overflow-y-auto border-t-4 border-foreground bg-background outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset', beside ? 'max-h-[calc(100dvh-8.5rem)]' : 'fixed inset-x-0 bottom-0 z-40 max-h-[55dvh] pb-[env(safe-area-inset-bottom)]')}
    >
      <div className={beside ? '@container pr-3' : 'lookup-column mx-auto max-w-2xl px-5'}>
        <div className="sticky top-0 flex items-center justify-between bg-background pt-2">
          <div lang="en" className="flex min-w-0 flex-wrap items-baseline gap-x-3">
            <h2 style={{ '--ems': widestRunEms(title) } as CSSProperties} className={cn('min-w-0 font-bold wrap-anywhere', beside ? 'text-[clamp(1.125rem,calc((100cqi-3rem)/var(--ems)),2rem)] leading-tight' : 'text-xl')}>
              {title}
            </h2>
            {tappedForm && <p className="min-w-0 text-muted-foreground wrap-anywhere">{tappedForm}</p>}
          </div>
          <Button variant="ghost" size="icon" className="-mr-3 size-11" aria-label="關閉" onClick={onClose}>
            <X className="size-5" />
          </Button>
        </div>
        {children}
      </div>
    </section>
  )
  return beside ? createPortal(lookup, beside) : lookup
}
