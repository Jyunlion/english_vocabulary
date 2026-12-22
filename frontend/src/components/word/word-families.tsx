import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import type { Word } from '@/lib/book'

const firstShown = 10

type Family = { root: string; meaning: string; words: { headword: string; meaning: string; learned: boolean }[] }

export function WordFamilies({ word }: { word: Word }) {
  const [opened, setOpened] = useState(false)
  if (!word.parts?.some(({ kind }) => kind === 'root')) return null
  return (
    <details className="group/family border-y" onToggle={(event) => event.currentTarget.open && setOpened(true)}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <span className="flex-1 group-open/family:font-bold">同字根的單字</span>
        <ChevronDown aria-hidden className="size-5 shrink-0 group-open/family:rotate-180" />
      </summary>
      {opened && <Families wordId={word.id} />}
    </details>
  )
}

function Families({ wordId }: { wordId: number }) {
  const families = useQuery({
    queryKey: ['families', wordId],
    queryFn: async () => (await api<{ families: Family[] }>(`/words/${wordId}/families`)).families,
  })
  return (
    <div className="space-y-5 pt-2 pb-5">
      <QueryState query={families}>
        {(found) =>
          found.length === 0 ? (
            <p>書裡沒有其他同字根的單字。</p>
          ) : (
            found.map((family) => <FamilyList key={family.root} family={family} />)
          )
        }
      </QueryState>
    </div>
  )
}

function FamilyList({ family: { root, meaning, words } }: { family: Family }) {
  const [showsAll, setShowsAll] = useState(false)
  const shown = showsAll ? words : words.slice(0, firstShown)
  return (
    <section>
      <h3 lang="en">
        <span className="mr-2 text-xl font-bold text-root-part">{root}</span>
        {meaning}
      </h3>
      <ul className="mt-2 space-y-1">
        {shown.map((member) => (
          <li key={member.headword}>
            <span lang="en" className="mr-2 font-bold">
              {member.headword}
            </span>
            {member.meaning}
            {member.learned && <span className="ml-2 text-muted-foreground">學過</span>}
          </li>
        ))}
      </ul>
      {shown.length < words.length && (
        <Button variant="ghost" className="-ml-4 h-11 text-base" onClick={() => setShowsAll(true)}>
          再看 {words.length - shown.length} 個
        </Button>
      )}
    </section>
  )
}
