import { CircleCheckBig } from 'lucide-react'
import { Link } from 'react-router'
import { IconLine } from '@/components/icon-line'
import { useSections, type SectionProgress } from '@/features/book/api'

export function FinishedSections({ affixes }: { affixes: string[] }) {
  const { data: sections = [] } = useSections()
  return (
    <IconLine Icon={CircleCheckBig}>
      {affixes.map((affix, index) => (
        <span key={affix}>
          {index > 0 && ', '}
          <SectionLink affix={affix} section={mostLearned(sections.filter((section) => section.affix === affix))} />
        </span>
      ))}{' '}
      都學過了
    </IconLine>
  )
}

function SectionLink({ affix, section }: { affix: string; section?: SectionProgress }) {
  if (!section) return <strong lang="en">{affix}</strong>
  return (
    <Link lang="en" to={`/book/${section.id}`} className="inline-flex min-h-11 items-center font-bold underline underline-offset-4">
      {affix}
    </Link>
  )
}

function mostLearned(sections: SectionProgress[]): SectionProgress | undefined {
  const left = ({ wordCount, learnedCount }: SectionProgress) => wordCount - learnedCount
  return sections.toSorted((a, b) => left(a) - left(b))[0]
}
