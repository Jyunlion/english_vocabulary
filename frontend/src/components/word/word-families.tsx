import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown, X } from 'lucide-react'
import { RevealButton } from '@/components/reveal-button'
import { QueryState } from '@/components/query-state'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { AddPair } from '@/components/word/add-pair'
import type { Word } from '@/lib/book'
import { breakdownOf } from '@/lib/breakdown'
import { BookReading } from './book-reading'
import { useLookup } from '@/lib/lookup'
import { usePairing } from '@/lib/use-pairing'
import { cn } from '@/lib/utils'

const firstShown = 10

type Member = { id: number; headword: string; meaning: string; learned: boolean }
type Family = { form: string; kind: 'prefix' | 'root'; meaning: string; translation: string; words: Member[] }
type RelatedWords = { families: Family[]; lookalikes: Member[]; paired: Member[] }

function FamilyMeaning({ word, family: { form, meaning, translation } }: { word: Word; family: Family }) {
  const onlyInBook = breakdownOf(word).book.filter((part) => part.form === form && part.meaning === meaning)
  if (onlyInBook.length > 0) return <BookReading parts={onlyInBook} hidesForms />
  return (
    <>
      <span lang="en">{meaning}</span>
      {translation && <span className="ml-2">{translation}</span>}
    </>
  )
}

function sharedParts({ parts }: Word) {
  return (parts ?? []).filter(({ kind }) => kind !== 'suffix')
}

export function WordFamilies({ word }: { word: Word }) {
  const [opened, setOpened] = useState(false)
  return (
    <details className="group/family" onToggle={(event) => event.currentTarget.open && setOpened(true)}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <span className="flex flex-1 flex-wrap items-baseline gap-x-3">
          <span className="group-open/family:font-bold">同字根、容易搞混的單字</span>
          <span lang="en" className="flex gap-2 font-bold group-open/family:hidden">
            {sharedParts(word).map(({ form, kind }) => (
              <span key={`${kind}-${form}`} className={kind === 'prefix' ? 'text-prefix' : 'text-root-part'}>
                {form}
              </span>
            ))}
          </span>
        </span>
        <ChevronDown aria-hidden className="size-5 shrink-0 group-open/family:rotate-180" />
      </summary>
      {opened && <Families word={word} />}
    </details>
  )
}

function Families({ word }: { word: Word }) {
  const wordId = word.id
  const pairing = usePairing(wordId)
  const [removed, setRemoved] = useState<Member | null>(null)
  const related = useQuery({
    queryKey: ['families', wordId],
    queryFn: () => api<RelatedWords>(`/words/${wordId}/families`),
  })
  return (
    <div className="space-y-5 pt-2 pb-5">
      <QueryState query={related}>
        {({ families, lookalikes, paired }) => (
          <>
            {paired.length > 0 && (
              <section>
                <h2 className="text-lg font-bold">我會搞混的</h2>
                <Members words={paired} onRemove={(member) => pairing.mutate({ otherId: member.id, method: 'DELETE' }, { onSuccess: () => setRemoved(member) })} />
              </section>
            )}
            {removed && !paired.some(({ id }) => id === removed.id) && (
              <p role="status" className="flex flex-wrap items-center gap-x-3">
                <span>
                  已拿掉{' '}
                  <span lang="en" className="font-bold">
                    {removed.headword}
                  </span>
                </span>
                <Button variant="outline" className="h-11 text-base" disabled={pairing.isPending} onClick={() => pairing.mutate({ otherId: removed.id, method: 'PUT' })}>
                  加回來
                </Button>
              </p>
            )}
            {pairing.error && (
              <p role="alert" className="text-destructive">
                {pairing.error.message}
              </p>
            )}
            <AddPair word={word} paired={paired.map(({ id }) => id)} />
            {families.length + lookalikes.length === 0 && <p>書裡沒有同字根或容易搞混的單字。</p>}
            {families.map((family) => (
              <section key={`${family.kind}-${family.form}`}>
                <h2>
                  <span lang="en" className={cn('mr-2 text-xl font-bold', family.kind === 'prefix' ? 'text-prefix' : 'text-root-part')}>
                    {family.kind === 'prefix' ? `${family.form}-` : family.form}
                  </span>
                  <FamilyMeaning word={word} family={family} />
                </h2>
                <Members words={family.words} />
              </section>
            ))}
            {families.length > 0 && lookalikes.length === 0 && <p>書裡沒有拼法很像的單字。</p>}
            {lookalikes.length > 0 && (
              <section>
                <h2 className="text-lg font-bold">拼法很像，別搞混</h2>
                <Members words={lookalikes} />
              </section>
            )}
          </>
        )}
      </QueryState>
    </div>
  )
}

function Members({ words, onRemove }: { words: Member[]; onRemove?: (member: Member) => void }) {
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
              <Button variant="ghost" className="h-11 shrink-0 px-3 text-base" aria-label={`拿掉 ${member.headword}`} onClick={() => onRemove(member)}>
                <X aria-hidden />
                拿掉
              </Button>
            )}
          </li>
        ))}
      </ul>
      {shown.length < words.length && (
        <RevealButton onClick={() => setShowsAll(true)}>
          再看 {words.length - shown.length} 個
        </RevealButton>
      )}
    </>
  )
}
