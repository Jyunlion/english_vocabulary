import { useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useProceedKey } from '@/lib/shortcuts'
import { useTopOfScreen } from '@/lib/use-top-of-screen'
import type { ClueExamples } from './clue-examples'
import { ClueSketch } from './clue-sketch'
import type { Clue } from './kept-practice'

const kinds = ['自己想', '四選一', '混著問'] as const
export type ClueKind = (typeof kinds)[number]
export type ClueChoice = { clue: Clue; label: string; kind: ClueKind; count?: number }

const mostSuggested = 4
const chinese = /\p{Script=Han}/u

type ClueChoicesProps = { name: string; wordCount: number; choices: ClueChoice[]; examples: ClueExamples; asksParts: boolean; startsWide: boolean; onChosen: (clue: Clue) => void }

export function ClueChoices({ name, wordCount, choices, examples, asksParts, startsWide, onChosen }: ClueChoicesProps) {
  const isShort = choices.length <= mostSuggested + 1
  const everyWordFirst = [...choices.filter(({ count }) => count === undefined), ...choices.filter(({ count }) => count !== undefined)]
  const suggested = isShort ? choices : everyWordFirst.slice(0, mostSuggested)
  const others = everyWordFirst.slice(suggested.length)
  const [showsOthers, setShowsOthers] = useState(startsWide)
  const [first, ...alternatives] = suggested
  const sketches = { examples, asksParts }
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
        <Button className="@container block h-auto w-full p-3 text-left whitespace-normal short:p-2.5" onClick={() => onChosen(first.clue)}>
          <ClueSketch clue={first.clue} {...sketches} isMain />
          <span className="mt-2.5 flex items-center justify-between gap-3 px-1 short:mt-1.5">
            <span className="min-w-0 text-base font-normal">{first.label}</span>
            <span className="flex shrink-0 items-center gap-1 text-xl">
              開始
              <ChevronRight aria-hidden className="size-5" />
            </span>
          </span>
        </Button>
        <ul className="mt-2">
          {alternatives.map((choice) => (
            <ChoiceRow key={choice.clue} choice={choice} sketches={sketches} saysKind onChosen={onChosen} />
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
              <Kind key={kind} kind={kind} choices={others.filter((choice) => choice.kind === kind)} sketches={sketches} onChosen={onChosen} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

type Sketches = { examples: ClueExamples; asksParts: boolean }

function Kind({ kind, choices, sketches, onChosen }: { kind: ClueKind; choices: ClueChoice[]; sketches: Sketches; onChosen: (clue: Clue) => void }) {
  if (choices.length === 0) return null
  return (
    <section>
      <h3 className="border-b pb-2 font-bold">{kind}</h3>
      <ul>
        {choices.map((choice) => (
          <ChoiceRow key={choice.clue} choice={choice} sketches={sketches} onChosen={onChosen} />
        ))}
      </ul>
    </section>
  )
}

type ChoiceRowProps = { choice: ClueChoice; sketches: Sketches; saysKind?: boolean; onChosen: (clue: Clue) => void }

function ChoiceRow({ choice: { clue, label, kind, count }, sketches, saysKind = false, onChosen }: ChoiceRowProps) {
  return (
    <li className="border-b">
      <button type="button" className="flex w-full items-center gap-2 py-2.5 text-left outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50" onClick={() => onChosen(clue)}>
        <span className="@container min-w-0 flex-1">
          <ClueSketch clue={clue} {...sketches} />
          <span className="mt-1 flex justify-between gap-3 text-base leading-snug text-muted-foreground">
            <span className="min-w-0">{label}</span>
            {count !== undefined && <span className="shrink-0 tabular-nums">{count} 個</span>}
            {saysKind && count === undefined && <span className="sr-only">{kind}</span>}
          </span>
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0" />
      </button>
    </li>
  )
}
