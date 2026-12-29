import { ChevronDown } from 'lucide-react'
import { KeptDetails } from '@/components/kept-details'
import { RowLink } from '@/components/row-link'
import { useGuides } from './api'

export function Guides() {
  const { data: guides = [] } = useGuides()
  if (guides.length === 0) return null
  return (
    <KeptDetails
      name="guides"
      className="group border-b"
      summary={
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <h3 className="flex-1 group-open:font-bold">學習方法與使用說明</h3>
          <span className="text-muted-foreground">{guides.length} 篇</span>
          <ChevronDown aria-hidden className="size-5 shrink-0 group-open:rotate-180" />
        </summary>
      }
    >
      <div className="mb-4 ml-4 border-t">
        {guides.map(({ id, title }) => (
          <RowLink key={id} to={`/guides/${id}`} className="last:border-b-0">
            {title}
          </RowLink>
        ))}
      </div>
    </KeptDetails>
  )
}
