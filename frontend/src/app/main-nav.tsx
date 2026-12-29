import { useState } from 'react'
import { CalendarDays, LibraryBig, ListChecks, Sun, type LucideIcon } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { useDoubleTap } from '@/lib/use-double-tap'
import { cn } from '@/lib/utils'
import { navSection, type NavPath } from './nav-section'

const places: { to: NavPath; label: string; Icon: LucideIcon }[] = [
  { to: '/', label: '今天', Icon: Sun },
  { to: '/book', label: '全書', Icon: LibraryBig },
  { to: '/learned', label: '練習', Icon: ListChecks },
  { to: '/calendar', label: '紀錄', Icon: CalendarDays },
]

export function MainNav() {
  const { pathname, state, key } = useLocation()
  const [tapped, setTapped] = useState<{ to: NavPath; from: string } | null>(null)
  if (tapped && tapped.from !== key) setTapped(null)
  const here = tapped?.from === key ? tapped.to : navSection(pathname, state)
  const isDoubleTap = useDoubleTap(null)
  return (
    <nav
      aria-label="主要"
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-background pb-[env(safe-area-inset-bottom)] sm:static sm:border-t-0 sm:py-4 lg:sticky lg:top-0 lg:py-8"
    >
      <ul className="mx-auto grid max-w-2xl grid-cols-4 sm:flex sm:gap-7 lg:flex-col lg:gap-1">
        {places.map(({ to, label, Icon }) => (
          <li key={to}>
            <Link
              to={to}
              onClick={(event) => {
                if (isDoubleTap(event)) event.preventDefault()
                else if (!event.metaKey && !event.ctrlKey && !event.shiftKey) setTapped({ to, from: key })
              }}
              aria-current={pathname === to ? 'page' : here === to || undefined}
              className={cn(
                'flex h-16 flex-col items-center justify-center gap-1 border-t-4 pb-1 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset sm:h-11 sm:flex-row sm:gap-2 sm:border-t-0 sm:border-b-4 sm:pb-0 sm:text-lg lg:h-12 lg:justify-start lg:gap-2.5 lg:border-b-0 lg:border-l-4 lg:pl-3',
                here === to ? 'border-foreground font-bold' : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              <Icon aria-hidden strokeWidth={here === to ? 2.5 : 2} className="size-6 sm:size-5" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
