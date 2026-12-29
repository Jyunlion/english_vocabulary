import { useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useEnterToStart } from '@/lib/shortcuts'
import type { Clue } from './kept-practice'

const kinds = ['自己想', '四選一', '混著問'] as const
export type ClueKind = (typeof kinds)[number]
export type ClueChoice = { clue: Clue; label: string; kind: ClueKind; sample?: string; count?: number }

const mostChoicesAtOnce = 3

type ClueChoicesProps = { choices: ClueChoice[]; startsWide: boolean; onChosen: (clue: Clue) => void }

export function ClueChoices({ choices, startsWide, onChosen }: ClueChoicesProps) {
  const [showsAll, setShowsAll] = useState(startsWide || choices.length <= mostChoicesAtOnce)
  const [first, ...others] = choices
  useEnterToStart(() => onChosen(first.clue))
  return (
    <>
      <h1 className="text-3xl font-bold">要怎麼練習？</h1>
      <Button className="mt-7 h-auto min-h-14 w-full py-2 text-lg whitespace-normal" onClick={() => onChosen(first.clue)}>
        {first.kind === '四選一' && '四選一，'}
        {first.label}
      </Button>
      {showsAll
        ? kinds.map((kind) => <Kind key={kind} kind={kind} choices={others.filter((choice) => choice.kind === kind)} onChosen={onChosen} />)
        : others.length > 0 && (
            <Button variant="ghost" className="mt-3 h-12 w-full text-base" onClick={() => setShowsAll(true)}>
              其他 {others.length} 種練法
              <ChevronDown aria-hidden className="size-5" />
            </Button>
          )}
    </>
  )
}

function Kind({ kind, choices, onChosen }: { kind: ClueKind; choices: ClueChoice[]; onChosen: (clue: Clue) => void }) {
  if (choices.length === 0) return null
  return (
    <section className="mt-7">
      <h2 className="border-b border-foreground/20 pb-2 font-bold">{kind}</h2>
      <ul>
        {choices.map(({ clue, label, sample, count }) => (
          <li key={clue} className="border-b border-foreground/20">
            <button type="button" className="flex min-h-13 w-full items-center gap-3 py-2 text-left text-lg outline-none hover:bg-background focus-visible:ring-[3px] focus-visible:ring-ring/50" onClick={() => onChosen(clue)}>
              <span className="min-w-0 flex-1">
                {label}
                {sample && (
                  <span lang="en" className="block text-base text-muted-foreground">
                    {sample}
                  </span>
                )}
              </span>
              {count !== undefined && <span className="shrink-0 text-base text-muted-foreground tabular-nums">{count} 個</span>}
              <ChevronRight aria-hidden className="size-5 shrink-0" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
