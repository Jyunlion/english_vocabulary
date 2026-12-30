import { useId, useRef } from 'react'
import { ChevronDown, EyeOff } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router'
import { BackLink } from '@/components/back-link'
import { QueryState } from '@/components/query-state'
import { RowLink } from '@/components/row-link'
import { SearchField } from '@/components/search-field'
import { AffixSample } from '@/components/word/affix-sample'
import { WordPartsGuide } from '@/components/word/word-parts-guide'
import { AffixPracticeLink } from '@/features/learned/affix-practice-link'
import { useSlashToSearch } from '@/lib/shortcuts'
import { useIsWide } from '@/lib/use-is-wide'
import { cn } from '@/lib/utils'
import { byFirstLetter, filterAffixes, letterId, matchingAffixes, type AffixFilter } from './affixes'
import { useAffixes, type ListedAffix } from './api'
import { LetterStrip } from './letter-strip'
import { selected } from './selected'

type Filter = { value: AffixFilter; label: string }
type View = { text: string; covered: boolean; filter: AffixFilter; revealed: string[]; opened: string[] }

const firstView: View = { text: '', covered: false, filter: 'all', revealed: [], opened: [] }

const belowStrip = 'scroll-mt-14 sm:scroll-mt-26 xl:scroll-mt-14 sideways:scroll-mt-14'
const choice = 'relative min-h-11 border px-2.5 outline-none focus-visible:z-2 focus-visible:ring-[3px] focus-visible:ring-ring/50'

const openedRow = 'lg:border-foreground lg:shadow-[0_1px_0_var(--foreground)] lg:after:absolute lg:after:top-full lg:after:left-8 lg:after:border-x-8 lg:after:border-t-8 lg:after:border-x-transparent lg:after:border-t-foreground'

function useKeptView() {
  const { state } = useLocation()
  const navigate = useNavigate()
  const view = { ...firstView, ...(state as Partial<View> | null) }
  return [view, (change: Partial<View>) => void navigate('.', { replace: true, state: { ...view, ...change } })] as const
}

export function AffixesPage() {
  const affixes = useAffixes()
  return (
    <>
      <BackLink to="/book" label="全書" />
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold">字首字根一覽表</h1>
        {affixes.data && <AffixPracticeLink affixes={affixes.data} />}
      </div>
      <QueryState query={affixes}>{(data) => <AffixList affixes={data} />}</QueryState>
    </>
  )
}

function AffixList({ affixes }: { affixes: ListedAffix[] }) {
  const [{ text, covered, filter, revealed, opened }, change] = useKeptView()
  const searchField = useRef<HTMLInputElement>(null)
  useSlashToSearch(searchField)
  const filters = ([
    { value: 'all', label: '全部' },
    { value: 'learned', label: '學過的' },
    { value: 'forgotten', label: '常忘記的' },
  ] as Filter[]).filter(({ value }) => value === filter || value === 'all' || filterAffixes(affixes, value).length > 0)
  const groups = byFirstLetter(matchingAffixes(filterAffixes(affixes, filter), text))

  function press({ affix }: ListedAffix) {
    if (covered && !revealed.includes(affix)) change({ revealed: [...revealed, affix] })
    else change({ opened: opened.includes(affix) ? opened.filter((other) => other !== affix) : [...opened, affix] })
  }

  return (
    <>
      <div className="mt-3 mb-2 flex gap-2 lg:mt-4 lg:mb-3 lg:gap-6">
        <SearchField field={searchField} hasShortcut label="找字首字根" placeholder="aud、聽" className="min-w-0 flex-1" value={text} onChange={(typed) => change({ text: typed })} />
        {filters.length > 1 && <Filters filters={filters} chosen={filter} onChoose={(value) => change({ filter: value })} />}
      </div>
      {groups.length === 0 ? (
        <p role="status" className="mt-6">
          找不到這個字首或字根。
        </p>
      ) : (
        <>
          <LetterStrip letters={byFirstLetter(affixes).map(({ letter }) => letter)} available={groups.map(({ letter }) => letter)} />
          <div className="relative">
            <button type="button" aria-pressed={covered} className={cn(choice, 'absolute top-1 right-0 flex items-center gap-1.5', covered ? selected : 'hover:bg-muted')} onClick={() => change({ covered: !covered, revealed: [], opened: [] })}>
              <EyeOff aria-hidden className="size-5" />
              遮住意思
            </button>
          </div>
          {groups.map(({ letter, affixes: group }) => (
            <section key={letter} className="mb-4">
              <h2 id={letterId(letter)} tabIndex={-1} className={cn('flex min-h-12 items-end pb-1 text-2xl leading-tight font-bold outline-none', belowStrip)}>
                {letter}
              </h2>
              <ul className="lg:grid lg:grid-flow-row-dense lg:grid-cols-2 lg:gap-x-14">
                {group.map((affix) => (
                  <Row
                    key={affix.affix}
                    affix={affix}
                    isCovered={covered && !revealed.includes(affix.affix)}
                    isOpen={opened.includes(affix.affix)}
                    showsForgotten={filter === 'forgotten'}
                    onPress={() => press(affix)}
                  />
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
      <div className="mt-8">
        <WordPartsGuide />
      </div>
    </>
  )
}

type FiltersProps = { filters: Filter[]; chosen: AffixFilter; onChoose: (filter: AffixFilter) => void }

function Filters({ filters, chosen, onChoose }: FiltersProps) {
  const isWide = useIsWide()
  if (!isWide) {
    return (
      <div className="relative shrink-0">
        <select
          aria-label="顯示"
          value={chosen}
          className={cn('h-12 appearance-none rounded-md border bg-background pr-9 pl-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50', chosen !== 'all' && selected)}
          onChange={({ target }) => onChoose(target.value as AffixFilter)}
        >
          {filters.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-2.5 size-5 -translate-y-1/2" />
      </div>
    )
  }
  return (
    <div role="group" aria-label="顯示" className="flex shrink-0">
      {filters.map(({ value, label }) => (
        <button key={value} type="button" aria-pressed={value === chosen} className={cn(choice, '-ml-px px-4 first:ml-0', value === chosen ? selected : 'hover:bg-muted')} onClick={() => onChoose(value)}>
          {label}
        </button>
      ))}
    </div>
  )
}

type RowProps = { affix: ListedAffix; isCovered: boolean; isOpen: boolean; showsForgotten: boolean; onPress: () => void }

function Row({ affix, isCovered, isOpen, showsForgotten, onPress }: RowProps) {
  const panelId = useId()
  const { variants, meaning, translation, timesForgotten, sectionId, sample } = affix
  const shows = isOpen && !isCovered
  return (
    <li className="group/row border-b lg:contents">
      <button
        type="button"
        aria-expanded={isCovered ? undefined : isOpen}
        aria-controls={shows ? panelId : undefined}
        className={cn('grid min-h-15 w-full grid-cols-[minmax(6rem,32%)_1fr_auto] items-center gap-x-3 py-1.5 text-left leading-snug outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 lg:relative lg:border-b', shows && openedRow, belowStrip)}
        onClick={onPress}
      >
        <span lang="en" className="min-w-0 break-words">
          <span className={cn('block text-xl leading-snug font-bold', affix.affix.endsWith('-') ? 'text-prefix' : 'text-root-part')}>{affix.affix}</span>
          {variants.length > 0 && <span className="block text-sm text-muted-foreground">{variants.join(', ')}</span>}
        </span>
        {isCovered ? (
          <span className="flex h-11 items-center bg-field px-3 text-muted-foreground">看意思</span>
        ) : (
          <span className="flex min-w-0 flex-wrap items-center gap-x-2">
            <span className="min-w-min flex-[1_1_5rem]">
              {translation && <span className="block text-lg leading-snug">{translation}</span>}
              <span lang="en" className={translation ? 'block text-muted-foreground' : 'block text-lg leading-snug'}>
                {meaning}
              </span>
            </span>
            {showsForgotten && <span className="shrink-0 text-muted-foreground">忘過 {timesForgotten} 次</span>}
          </span>
        )}
        <ChevronDown aria-hidden className={cn('size-5 shrink-0', shows && 'rotate-180')} />
      </button>
      {shows && (
        <div id={panelId} className="pb-4 lg:col-span-full lg:mb-4 lg:grid lg:grid-cols-2 lg:gap-x-14 lg:border-b">
          <AffixSample sample={sample} className="lg:group-even/row:order-last" />
          <div>
            {!showsForgotten && timesForgotten > 0 && <p className="mt-3 text-muted-foreground">單字忘過 {timesForgotten} 次</p>}
            {sectionId !== null && (
              <RowLink to={`/book/${sectionId}`} className="border-b-0">
                看這一組單字
              </RowLink>
            )}
          </div>
        </div>
      )}
    </li>
  )
}
