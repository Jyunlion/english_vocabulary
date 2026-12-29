import { useSections, type SectionDetail } from './api'
import { SectionLinks } from './section-links'

export function OtherSections({ section: { id, affix } }: { section: SectionDetail }) {
  const { data: sections = [] } = useSections()
  const others = sections.filter((other) => other.affix === affix && other.id !== id)
  if (others.length === 0) return null
  return (
    <section className="mt-10">
      <h2 className="mb-3 text-xl font-bold">
        另一組 <span lang="en">{affix}</span>
      </h2>
      <SectionLinks sections={others} showsGroup />
    </section>
  )
}
