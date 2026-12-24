import { X } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { useWayBack } from '@/lib/use-way-back'

const startingPages = ['/', '/learned', '/calendar', '/affixes']

export function LeaveLink({ to = '/' }: { to?: string }) {
  const goBack = useWayBack(to, ...startingPages)
  return (
    <Button asChild variant="ghost" size="icon" className="size-11 rounded-full">
      <Link to={to} onClick={goBack} aria-label="離開，進度已保留" title="離開（Esc）">
        <X className="size-5" />
      </Link>
    </Button>
  )
}
