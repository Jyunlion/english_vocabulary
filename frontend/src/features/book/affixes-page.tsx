import { ChevronDown, ChevronRight, Eye, EyeOff } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router'
import { BackLink } from '@/components/back-link'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { WordPartsGuide } from '@/components/word/word-parts-guide'
import { AffixPracticeLink } from '@/features/learned/affix-practice-link'
import { AffixSample } from '@/components/word/affix-sample'
import { cn } from '@/lib/utils'
import { byFirstLetter, filterAffixes, matchingAffixes, type AffixFilter } from './affixes'
import { useAffixes, type ListedAffix } from './api'

type View = { text: string; covered: boolean; filter: AffixFilter; revealed: string[] }

const firstView: View = { text: '', covered: false, filter: 'all', revealed: [] }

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
      <h1 className="text-3xl font-bold">字首字根一覽表</h1>
      <WordPartsGuide />
      <QueryState query={affixes}>{(data) => <AffixList affixes={data} />}</QueryState>
    </>
  )
}

function AffixList({ affixes }: { affixes: ListedAffix[] }) {
  const [{ text, covered, filter, revealed }, change] = useKeptView()
  const filters = [
    { value: 'all', label: '全部' },
    { value: 'learned', label: '學過的' },
    { value: 'forgotten', label: '常忘記的' },
  ].filter(({ value }) => value === filter || value === 'all' || filterAffixes(affixes, value as AffixFilter).length > 0)
  return (
    <>
      <AffixPracticeLink affixes={affixes} />
      <Input
        type="search"
        aria-label="找字首字根"
        placeholder="輸入拼法或意思，例如 aud、聽"
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        maxLength={50}
        className="mt-6 h-12 text-base md:text-base"
        defaultValue={text}
        onChange={(event) => change({ text: event.target.value })}
      />
      {filters.length > 1 && (
        <div role="group" aria-label="顯示" className="mt-3 flex">
          {filters.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={value === filter}
              className={cn('min-h-11 flex-1 border border-l-0 px-2 outline-none first:border-l focus-visible:ring-[3px] focus-visible:ring-ring/50', value === filter ? 'border-foreground bg-foreground font-bold text-background' : 'hover:bg-muted')}
              onClick={() => change({ filter: value as AffixFilter })}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <Button variant="outline" aria-pressed={covered} className="mt-3 mb-8 h-auto min-h-12 max-w-full py-2 text-base whitespace-normal" onClick={() => change({ covered: !covered, revealed: [] })}>
        {covered ? <Eye aria-hidden className="size-5" /> : <EyeOff aria-hidden className="size-5" />}
        {covered ? '顯示全部意思' : '遮住意思'}
      </Button>
      <Letters
        byLetter={filter !== 'forgotten'}
        affixes={matchingAffixes(filterAffixes(affixes, filter), text)}
        isCovered={({ affix }) => covered && !revealed.includes(affix)}
        onReveal={({ affix }) => change({ revealed: [...revealed, affix] })}
      />
    </>
  )
}

type LettersProps = { byLetter: boolean; affixes: ListedAffix[]; isCovered: (affix: ListedAffix) => boolean; onReveal: (affix: ListedAffix) => void }

function Letters({ byLetter, affixes, isCovered, onReveal }: LettersProps) {
  if (affixes.length === 0) return <p role="status">找不到這個字首或字根。</p>
  const list = (group: ListedAffix[]) => (
    <ul>
      {group.map((affix) => (
        <Row key={affix.affix} affix={affix} covered={isCovered(affix)} onReveal={() => onReveal(affix)} />
      ))}
    </ul>
  )
  if (!byLetter) return list(affixes)
  return byFirstLetter(affixes).map(({ letter, affixes: group }) => (
    <section key={letter} className="mb-8">
      <h2 className="border-b-2 border-foreground pb-1 text-xl font-bold">{letter}</h2>
      {list(group)}
    </section>
  ))
}

function Row({ affix, covered, onReveal }: { affix: ListedAffix; covered: boolean; onReveal: () => void }) {
  const spelling = (
    <span lang="en">
      <span className="text-xl font-bold">{affix.affix}</span>
      {affix.variants.length > 0 && <span className="ml-3 text-muted-foreground">{affix.variants.join(', ')}</span>}
    </span>
  )
  if (covered) {
    return (
      <li className="border-b">
        <button
          type="button"
          className="flex min-h-14 w-full items-center justify-between gap-4 py-3 text-left outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
          onClick={onReveal}
        >
          {spelling}
          <span className="flex shrink-0 items-center gap-1 text-muted-foreground">
            看意思
            <ChevronDown aria-hidden className="size-5" />
          </span>
        </button>
      </li>
    )
  }
  return (
    <li className="border-b py-4">
      {affix.sectionId === null ? (
        spelling
      ) : (
        <Link to={`/book/${affix.sectionId}`} className="flex min-h-11 items-center justify-between gap-3 underline-offset-4 hover:underline">
          {spelling}
          <ChevronRight aria-hidden className="size-5 shrink-0" />
        </Link>
      )}
      <p lang="en" className="text-lg">
        {affix.meaning}
      </p>
      {affix.timesForgotten > 0 && <p className="float-right text-muted-foreground">單字忘過 {affix.timesForgotten} 次</p>}
      {affix.translation && <p className="text-lg">{affix.translation}</p>}
      <AffixSample sample={affix.sample} />
    </li>
  )
}
