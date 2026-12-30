import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type RevealButtonProps = { isOpen?: boolean; label?: string; className?: string; onClick: () => void; children: ReactNode }

export function RevealButton({ isOpen, label, className, onClick, children }: RevealButtonProps) {
  return (
    <Button variant="ghost" className={cn('-ml-3 h-11 gap-1 text-base text-muted-foreground', className)} aria-label={label} aria-expanded={isOpen} onClick={onClick}>
      {children}
      <ChevronDown aria-hidden className={cn('size-5', isOpen && 'rotate-180')} />
    </Button>
  )
}
