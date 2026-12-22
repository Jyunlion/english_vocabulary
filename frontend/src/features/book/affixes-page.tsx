import { useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { Link } from 'react-router'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AffixSample } from './affix-sample'
import { byFirstLetter, matchingAffixes } from './affixes'
import { useAffixes, type ListedAffix } from './api'

export function AffixesPage() {
  const affixes = useAffixes()
  const [text, setText] = useState('')
  const [covered, setCovered] = useState(false)
  return (
    <>
      <Link to="/book" className="mb-4 -ml-1 inline-flex h-11 items-center gap-1 hover:underline">
        <ChevronLeft className="size-5" />
        全書
      </Link>
      <h1 className="text-3xl font-bold">字首字根一覽表</h1>
      <p className="mt-3">每個都附一個常見的單字，幫你記住它的意思。</p>
      <Input
        type="search"
        aria-label="找字首字根"
        placeholder="輸入拼法或意思，例如 aud、hear"
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        maxLength={50}
        className="mt-6 h-12 text-base md:text-base"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <Button variant="outline" aria-pressed={covered} className="mt-3 mb-8 h-12 text-base" onClick={() => setCovered(!covered)}>
        {covered ? '顯示全部意思' : '遮住意思，自己想想看'}
      </Button>
      <QueryState query={affixes}>
        {(data) => <Letters key={String(covered)} affixes={matchingAffixes(data, text)} covered={covered} />}
      </QueryState>
    </>
  )
}

function Letters({ affixes, covered }: { affixes: ListedAffix[]; covered: boolean }) {
  if (affixes.length === 0) return <p role="status">找不到這個字首或字根。</p>
  return byFirstLetter(affixes).map(({ letter, affixes: group }) => (
    <section key={letter} className="mb-8">
      <h2 className="border-b-2 border-foreground pb-1 text-xl font-bold">{letter}</h2>
      <ul>
        {group.map((affix) => (
          <Row key={affix.affix} affix={affix} covered={covered} />
        ))}
      </ul>
    </section>
  ))
}

function Row({ affix, covered }: { affix: ListedAffix; covered: boolean }) {
  const [revealed, setRevealed] = useState(!covered)
  const spelling = (
    <span lang="en">
      <span className="text-xl font-bold">{affix.affix}</span>
      {affix.variants.length > 0 && <span className="ml-3 text-muted-foreground">{affix.variants.join(', ')}</span>}
    </span>
  )
  if (!revealed) {
    return (
      <li className="border-b">
        <button
          type="button"
          className="flex min-h-14 w-full items-center justify-between gap-4 py-3 text-left outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
          onClick={() => setRevealed(true)}
        >
          {spelling}
          <span className="shrink-0 text-muted-foreground">看意思</span>
        </button>
      </li>
    )
  }
  return (
    <li className="border-b py-4">
      {affix.sectionId === null ? (
        spelling
      ) : (
        <Link to={`/book/${affix.sectionId}`} className="flex min-h-11 items-center underline-offset-4 hover:underline">
          {spelling}
        </Link>
      )}
      <p lang="en" className="text-lg">
        {affix.meaning}
      </p>
      <AffixSample sample={affix.sample} />
    </li>
  )
}
