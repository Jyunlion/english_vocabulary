import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import type { Word } from '@/lib/book'
import { useLookup } from '@/lib/lookup'
import { cn } from '@/lib/utils'

const firstShown = 10

type Family = { form: string; kind: 'prefix' | 'root'; meaning: string; words: { headword: string; meaning: string; learned: boolean }[] }

export function WordFamilies({ word }: { word: Word }) {
  const [opened, setOpened] = useState(false)
  if (!word.parts?.some(({ kind }) => kind !== 'suffix')) return null
  return (
    <details className="group/family border-y" onToggle={(event) => event.currentTarget.open && setOpened(true)}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <span className="flex-1 group-open/family:font-bold">同字首、字根的單字</span>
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
            <p>書裡沒有其他同字首、字根的單字。</p>
          ) : (
            found.map((family) => <FamilyList key={`${family.kind}-${family.form}`} family={family} />)
          )
        }
      </QueryState>
    </div>
  )
}

function FamilyList({ family: { form, kind, meaning, words } }: { family: Family }) {
  const [showsAll, setShowsAll] = useState(false)
  const lookUp = useLookup()
  const shown = showsAll ? words : words.slice(0, firstShown)
  return (
    <section>
      <h3 lang="en">
        <span className={cn('mr-2 text-xl font-bold', kind === 'prefix' ? 'text-prefix' : 'text-root-part')}>{kind === 'prefix' ? `${form}-` : form}</span>
        {meaning}
      </h3>
      <ul className="mt-2 divide-y">
        {shown.map((member) => (
          <li key={member.headword}>
            <button
              type="button"
              className="flex min-h-11 w-full items-center gap-3 py-2 text-left outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
              onClick={() => lookUp?.(member.headword)}
            >
              <span className="flex-1">
                <span lang="en" className="mr-2 font-bold underline underline-offset-4">
                  {member.headword}
                </span>
                {member.meaning}
              </span>
              {member.learned && <span className="shrink-0 text-muted-foreground">學過</span>}
            </button>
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
