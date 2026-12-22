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

type Member = { headword: string; meaning: string; learned: boolean }
type Family = { form: string; kind: 'prefix' | 'root'; meaning: string; translation: string; words: Member[] }
type RelatedWords = { families: Family[]; lookalikes: Member[] }

export function WordFamilies({ word }: { word: Word }) {
  const [opened, setOpened] = useState(false)
  return (
    <details className="group/family border-y" onToggle={(event) => event.currentTarget.open && setOpened(true)}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <span className="flex-1 group-open/family:font-bold">同字根、容易搞混的單字</span>
        <ChevronDown aria-hidden className="size-5 shrink-0 group-open/family:rotate-180" />
      </summary>
      {opened && <Families wordId={word.id} />}
    </details>
  )
}

function Families({ wordId }: { wordId: number }) {
  const related = useQuery({
    queryKey: ['families', wordId],
    queryFn: () => api<RelatedWords>(`/words/${wordId}/families`),
  })
  return (
    <div className="space-y-5 pt-2 pb-5">
      <QueryState query={related}>
        {({ families, lookalikes }) => (
          <>
            {families.length + lookalikes.length === 0 && <p>書裡沒有同字根或容易搞混的單字。</p>}
            {families.map(({ form, kind, meaning, translation, words }) => (
              <section key={`${kind}-${form}`}>
                <h3>
                  <span lang="en" className={cn('mr-2 text-xl font-bold', kind === 'prefix' ? 'text-prefix' : 'text-root-part')}>
                    {kind === 'prefix' ? `${form}-` : form}
                  </span>
                  <span lang="en">{meaning}</span>
                  {translation && <span className="ml-2">{translation}</span>}
                </h3>
                <Members words={words} />
              </section>
            ))}
            {families.length > 0 && lookalikes.length === 0 && <p>書裡沒有拼法很像的單字。</p>}
            {lookalikes.length > 0 && (
              <section>
                <h3 className="text-lg font-bold">拼法很像，別搞混</h3>
                <Members words={lookalikes} />
              </section>
            )}
          </>
        )}
      </QueryState>
    </div>
  )
}

function Members({ words }: { words: Member[] }) {
  const [showsAll, setShowsAll] = useState(false)
  const lookUp = useLookup()
  const shown = showsAll ? words : words.slice(0, firstShown)
  return (
    <>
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
    </>
  )
}
