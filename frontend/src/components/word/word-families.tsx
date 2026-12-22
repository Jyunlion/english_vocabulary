import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { AddPair } from '@/components/word/add-pair'
import type { Word } from '@/lib/book'
import { useLookup } from '@/lib/lookup'
import { usePairing } from '@/lib/use-pairing'
import { cn } from '@/lib/utils'

const firstShown = 10

type Member = { id: number; headword: string; meaning: string; learned: boolean }
type Family = { form: string; kind: 'prefix' | 'root'; meaning: string; translation: string; words: Member[] }
type RelatedWords = { families: Family[]; lookalikes: Member[]; paired: Member[] }

export function WordFamilies({ word }: { word: Word }) {
  const [opened, setOpened] = useState(false)
  return (
    <details className="group/family border-y" onToggle={(event) => event.currentTarget.open && setOpened(true)}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <span className="flex-1 group-open/family:font-bold">同字根、容易搞混的單字</span>
        <ChevronDown aria-hidden className="size-5 shrink-0 group-open/family:rotate-180" />
      </summary>
      {opened && <Families word={word} />}
    </details>
  )
}

function Families({ word }: { word: Word }) {
  const wordId = word.id
  const pairing = usePairing(wordId)
  const related = useQuery({
    queryKey: ['families', wordId],
    queryFn: () => api<RelatedWords>(`/words/${wordId}/families`),
  })
  return (
    <div className="space-y-5 pt-2 pb-5">
      <QueryState query={related}>
        {({ families, lookalikes, paired }) => (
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
            {paired.length > 0 && (
              <section>
                <h3 className="text-lg font-bold">我會搞混的</h3>
                <Members words={paired} onRemove={(otherId) => pairing.mutate({ otherId, method: 'DELETE' })} />
                {pairing.error && (
                  <p role="alert" className="text-destructive">
                    {pairing.error.message}
                  </p>
                )}
              </section>
            )}
            {lookalikes.length > 0 && (
              <section>
                <h3 className="text-lg font-bold">拼法很像，別搞混</h3>
                <Members words={lookalikes} />
              </section>
            )}
            <AddPair word={word} paired={paired.map(({ id }) => id)} />
          </>
        )}
      </QueryState>
    </div>
  )
}

function Members({ words, onRemove }: { words: Member[]; onRemove?: (id: number) => void }) {
  const [showsAll, setShowsAll] = useState(false)
  const lookUp = useLookup()
  const shown = showsAll ? words : words.slice(0, firstShown)
  return (
    <>
      <ul className="mt-2 divide-y">
        {shown.map((member) => (
          <li key={member.id} className="flex items-center">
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
            {onRemove && (
              <Button variant="ghost" className="h-11 shrink-0 px-3 text-base" aria-label={`不再和 ${member.headword} 放在一起`} onClick={() => onRemove(member.id)}>
                拿掉
              </Button>
            )}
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
