import { useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useProceedKey } from '@/lib/shortcuts'
import { useTopOfScreen } from '@/lib/use-top-of-screen'
import type { Clue } from './kept-practice'

const kinds = ['自己想', '四選一', '混著問'] as const
export type ClueKind = (typeof kinds)[number]
export type ClueChoice = { clue: Clue; label: string; kind: ClueKind; sample?: string; count?: number }

const mostSuggested = 4
const chinese = /\p{Script=Han}/u

type ClueChoicesProps = { name: string; wordCount: number; choices: ClueChoice[]; startsWide: boolean; onChosen: (clue: Clue) => void }

export function ClueChoices({ name, wordCount, choices, startsWide, onChosen }: ClueChoicesProps) {
  const isShort = choices.length <= mostSuggested + 1
  const everyWordFirst = [...choices.filter(({ count }) => count === undefined), ...choices.filter(({ count }) => count !== undefined)]
  const suggested = isShort ? choices : everyWordFirst.slice(0, mostSuggested)
  const others = everyWordFirst.slice(suggested.length)
  const [showsOthers, setShowsOthers] = useState(startsWide)
  const [first, ...alternatives] = suggested
  const heading = useTopOfScreen()
  useProceedKey(() => onChosen(first.clue))

  return (
    <div className="flex flex-1 flex-col sideways:grid sideways:grid-cols-2">
      <section className="flex min-h-[29dvh] min-w-0 flex-col justify-end bg-field px-5 pt-3 pb-5 short:min-h-0 sm:px-8 sideways:justify-start">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h1 ref={heading} tabIndex={-1} lang={chinese.test(name) ? undefined : 'en'} className="text-3xl leading-snug font-bold hyphens-auto wrap-anywhere text-balance outline-none">
            {name}
          </h1>
          <p className="text-xl tabular-nums">{wordCount} 個</p>
        </div>
        <h2 className="mt-1 text-lg text-muted-foreground">要怎麼練習？</h2>
      </section>
      <div className="px-5 pt-5 pb-10 sm:px-8 sideways:pt-1">
        <Button className="h-auto min-h-18 w-full justify-between gap-3 px-5 py-3 text-left text-xl whitespace-normal short:min-h-14 short:py-2" onClick={() => onChosen(first.clue)}>
          <span className="min-w-0">
            {first.label}
            <Sample>{first.sample}</Sample>
          </span>
          <span className="flex shrink-0 items-center gap-1 text-lg">
            開始
            <ChevronRight aria-hidden className="size-5" />
          </span>
        </Button>
        <ul className="mt-2">
          {alternatives.map((choice) => (
            <ChoiceRow key={choice.clue} choice={choice} showsKind onChosen={onChosen} />
          ))}
        </ul>
        {others.length > 0 && !showsOthers && (
          <Button variant="ghost" className="mt-1 -ml-3 h-13 text-base text-muted-foreground" onClick={() => setShowsOthers(true)}>
            其他 {others.length} 種練法
            <ChevronDown aria-hidden className="size-5" />
          </Button>
        )}
        {others.length > 0 && showsOthers && (
          <div className="mt-7 space-y-6 sm:grid sm:grid-cols-2 sm:items-start sm:gap-x-8 sm:space-y-0 sideways:block sideways:space-y-4">
            {kinds.map((kind) => (
              <Kind key={kind} kind={kind} choices={others.filter((choice) => choice.kind === kind)} onChosen={onChosen} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function Kind({ kind, choices, onChosen }: { kind: ClueKind; choices: ClueChoice[]; onChosen: (clue: Clue) => void }) {
  if (choices.length === 0) return null
  return (
    <section>
      <h3 className="border-b pb-2 font-bold">{kind}</h3>
      <ul>
        {choices.map((choice) => (
          <ChoiceRow key={choice.clue} choice={choice} onChosen={onChosen} />
        ))}
      </ul>
    </section>
  )
}

function ChoiceRow({ choice: { clue, label, kind, sample, count }, showsKind = false, onChosen }: { choice: ClueChoice; showsKind?: boolean; onChosen: (clue: Clue) => void }) {
  return (
    <li className="border-b">
      <button type="button" className="flex min-h-14 w-full items-center gap-3 py-2 text-left text-lg leading-snug outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50" onClick={() => onChosen(clue)}>
        <span className="min-w-0 flex-1">
          {label}
          <Sample>{sample}</Sample>
        </span>
        {(showsKind || count !== undefined) && <span className="shrink-0 text-base text-muted-foreground tabular-nums">{count === undefined ? kind : `${count} 個`}</span>}
        <ChevronRight aria-hidden className="size-5 shrink-0" />
      </button>
    </li>
  )
}

function Sample({ children }: { children?: string }) {
  if (!children) return null
  return (
    <span lang="en" className="block text-base font-normal opacity-75">
      {children}
    </span>
  )
}
