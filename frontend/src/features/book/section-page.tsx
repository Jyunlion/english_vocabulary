import type { ReactNode } from 'react'
import { Headphones } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { canListen } from '@/features/learned/clips'
import { relatedTermsOf } from '@/features/learned/related-terms'
import { relatedTermsPath, practiceLeft, sectionPath } from '@/features/learned/kept-practice'
import { BackLink } from '@/components/back-link'
import { SideColumn } from '@/components/side-column'
import { QueryState } from '@/components/query-state'
import { Steady } from '@/components/steady'
import { affixColor } from '@/lib/book'
import { usePageTitle } from '@/lib/page-title'
import { useClipPlayer } from '@/lib/use-clip-player'
import { cn } from '@/lib/utils'
import { AffixSample } from '@/components/word/affix-sample'
import { learnedWords, useAffixes, useReadings, useSection, useSections, type ListedAffix, type SectionDetail } from './api'
import { groupLink } from './groups'
import { OtherSections } from './other-sections'
import { SharedStory } from './shared-story'
import { WordItem } from './word-item'

const secondary = 'h-auto min-h-12 flex-auto px-3 py-2 text-base whitespace-normal'

const columns = 'lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-x-10 xl:grid-cols-[22rem_minmax(0,1fr)] xl:gap-x-14'

export function SectionPage() {
  const { sectionId } = useParams()
  const section = useSection(sectionId ?? '')
  const affixes = useAffixes()
  const listed = useSections().data?.find(({ id }) => String(id) === sectionId)
  const about = section.data ?? listed
  usePageTitle(about?.affix)
  const frame = about && <SectionFrame section={about} listed={affixes.data?.find(({ affix }) => affix === about.affix)} />
  return (
    <>
      <BackLink to={about ? groupLink(about) : '/book'} label="全書" />
      <QueryState query={section} frame={frame}>{(data) => <Section section={data} frame={frame} />}</QueryState>
    </>
  )
}

function Section({ section, frame }: { section: SectionDetail; frame?: ReactNode }) {
  const player = useClipPlayer()
  const affixes = useAffixes()
  const loading = [affixes, useReadings()]
  const listed = affixes.data?.find(({ affix }) => affix === section.affix)
  return (
    <Steady until={loading} frame={frame}>
      <div className={columns}>
        <SideColumn isPinned>
          <SectionHeader section={section} listed={listed} />
          <SectionPractice section={section} />
        </SideColumn>
        <div>
          <ul className="mt-6 border-t lg:mt-0">
            {section.words.map((word) => (
              <li key={word.id} className="border-b">
                <WordItem word={word} player={player} />
              </li>
            ))}
          </ul>
          <SharedStory words={learnedWords(section)} label="一篇用到這組" origin={{ from: `/book/${section.id}` }} className="mt-8 mb-0" />
          <OtherSections section={section} />
          {player.failure && (
            <p role="alert" className="sticky bottom-(--bottom-nav,0px) bg-background py-4 text-destructive">
              {player.failure}
            </p>
          )}
        </div>
      </div>
    </Steady>
  )
}

type HeaderProps = { section: Omit<SectionDetail, 'words'>; listed?: ListedAffix }

function SectionHeader({ section, listed }: HeaderProps) {
  return (
    <header className="-mx-5 bg-field px-5 pt-3 pb-5 sm:mx-0">
      <h1 lang="en" className={cn('text-[clamp(2.5rem,15vw,4rem)] lg:text-[3.5rem] leading-tight font-bold break-words', affixColor(section.part))}>
        {section.affix}
      </h1>
      {listed?.translation && <p className="text-2xl font-bold">{listed.translation}</p>}
      <p lang="en" className={listed?.translation ? 'mt-1 text-lg' : 'text-2xl font-bold'}>
        {section.meaning}
        {section.variants.length > 0 && <span className="ml-3 text-lg font-normal text-muted-foreground">{section.variants.join(', ')}</span>}
      </p>
      {listed && <AffixSample sample={listed.sample} className="mt-4 border-t border-muted-foreground/40 px-0 pt-4 pb-0" />}
    </header>
  )
}

function SectionFrame({ section, listed }: HeaderProps) {
  return (
    <div className={columns}>
      <SectionHeader section={section} listed={listed} />
    </div>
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
    <div role="group" aria-label="練習這一組" className="mt-4 flex flex-wrap gap-2">
      <Button asChild className="h-auto min-h-12 w-full py-2 text-base whitespace-normal">
        <Link to={`${path}/practice`}>{left > 0 ? `接著練，還剩 ${left} 個` : `練習學過的 ${words.length} 個`}</Link>
      </Button>
      {canListen(words) && (
        <Button asChild variant="outline" className={secondary}>
          <Link to={`${path}/listen`}>
            <Headphones aria-hidden className="size-5" />
            連續播放
          </Link>
        </Button>
      )}
      {related.length > 0 && (
        <Button asChild variant="outline" className={secondary}>
          <Link to={`${relatedTermsPath(section.id)}/practice`}>{relatedLeft > 0 ? `衍生字和同義字還剩 ${relatedLeft} 個` : `練衍生字和同義字 ${related.length} 個`}</Link>
        </Button>
      )}
    </div>
  )
}
