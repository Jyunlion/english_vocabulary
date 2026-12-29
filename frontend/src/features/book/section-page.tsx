import { Headphones } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { canListen } from '@/features/learned/clips'
import { relatedTermsOf } from '@/features/learned/related-terms'
import { relatedTermsPath, practiceLeft, sectionPath } from '@/features/learned/kept-practice'
import { BackLink } from '@/components/back-link'
import { QueryState } from '@/components/query-state'
import { Steady } from '@/components/steady'
import { affixColor } from '@/lib/book'
import { useClipPlayer } from '@/lib/use-clip-player'
import { cn } from '@/lib/utils'
import { AffixSample } from '@/components/word/affix-sample'
import { learnedWords, useAffixes, useReadings, useSection, type SectionDetail } from './api'
import { groupLink } from './groups'
import { OtherSections } from './other-sections'
import { SharedStory } from './shared-story'
import { WordItem } from './word-item'

export function SectionPage() {
  const { sectionId } = useParams()
  const section = useSection(sectionId ?? '')
  return (
    <>
      <BackLink to={section.data ? groupLink(section.data) : '/book'} label="全書" />
      <QueryState query={section}>{(data) => <Section section={data} />}</QueryState>
    </>
  )
}

function Section({ section }: { section: SectionDetail }) {
  const player = useClipPlayer()
  const affixes = useAffixes()
  const loading = [affixes, useReadings()]
  const listed = affixes.data?.find(({ affix }) => affix === section.affix)
  return (
    <Steady until={loading}>
      <h1 lang="en" className={cn('text-4xl font-bold', affixColor(section.part))}>
        {section.affix}
      </h1>
      <p lang="en" className="mt-2 text-lg">
        {section.meaning}
        {section.variants.length > 0 && <span className="ml-3 text-muted-foreground">{section.variants.join(', ')}</span>}
      </p>
      {listed?.translation && <p className="mt-1 text-lg">{listed.translation}</p>}
      {listed && <AffixSample sample={listed.sample} />}
      <SectionPractice section={section} />
      <SharedStory words={learnedWords(section)} label="一篇用到這組" origin={{ from: `/book/${section.id}` }} className="mt-4 mb-0" />
      <ul className="mt-6 border-t">
        {section.words.map((word) => (
          <li key={word.id} className="border-b">
            <WordItem word={word} player={player} />
          </li>
        ))}
      </ul>
      <OtherSections section={section} />
      {player.failure && (
        <p role="alert" className="sticky bottom-(--bottom-nav,0px) bg-background py-4 text-destructive">
          {player.failure}
        </p>
      )}
    </Steady>
  )
}

function SectionPractice({ section }: { section: SectionDetail }) {
  const words = learnedWords(section)
  const path = sectionPath(section.id)
  const left = practiceLeft(path)
  const related = relatedTermsOf(words)
  const relatedLeft = practiceLeft(relatedTermsPath(section.id))
  if (words.length === 0) return null
  return (
    <div className="mt-6 flex flex-wrap gap-3">
      <Button asChild variant="outline" className="h-12 text-base">
        <Link to={`${path}/practice`}>{left > 0 ? `接著練，還剩 ${left} 個` : `練習學過的 ${words.length} 個`}</Link>
      </Button>
      {canListen(words) && (
        <Button asChild variant="outline" className="h-12 text-base">
          <Link to={`${path}/listen`}>
            <Headphones aria-hidden className="size-5" />
            連續播放
          </Link>
        </Button>
      )}
      {related.length > 0 && (
        <Button asChild variant="outline" className="h-12 text-base">
          <Link to={`${relatedTermsPath(section.id)}/practice`}>{relatedLeft > 0 ? `接著練衍生字和同義字，還剩 ${relatedLeft} 個` : `練習衍生字和同義字 ${related.length} 個`}</Link>
        </Button>
      )}
    </div>
  )
}
