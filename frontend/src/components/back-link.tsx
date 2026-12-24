import { ChevronLeft } from 'lucide-react'
import { Link } from 'react-router'
import { useWayBack } from '@/lib/use-way-back'

export function BackLink({ to, label }: { to: string; label: string }) {
  const goBack = useWayBack(to)
  return (
    <Link to={to} onClick={goBack} className="mb-4 -ml-1 inline-flex h-11 items-center gap-1 hover:underline">
      <ChevronLeft className="size-5" />
      {label}
    </Link>
  )
}
