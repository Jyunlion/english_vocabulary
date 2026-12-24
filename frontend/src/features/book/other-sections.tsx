import { Link } from 'react-router'
import { useSections, type SectionDetail } from './api'

export function OtherSections({ section: { id, affix } }: { section: SectionDetail }) {
  const { data: sections = [] } = useSections()
  const others = sections.filter((other) => other.affix === affix && other.id !== id)
  if (others.length === 0) return null
  return (
    <div className="mt-4">
      {others.map(({ id, part, group, wordCount, learnedCount }) => (
        <p key={id}>
          書裡還有另一組{' '}
          <Link to={`/book/${id}`} className="inline-flex min-h-11 items-center font-bold underline underline-offset-4">
            <span lang="en">{affix}</span>（Part {part}：{group}）
          </Link>
          ，學過 {learnedCount}，共 {wordCount}。
        </p>
      ))}
      <p className="text-muted-foreground">同一個單字在兩組都出現時，第二次只會複習，不會當成新單字再教一次。</p>
    </div>
  )
}
