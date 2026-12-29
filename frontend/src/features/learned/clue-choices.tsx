import { useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useEnterToStart } from '@/lib/shortcuts'
import { useTopOfScreen } from '@/lib/use-top-of-screen'
import { cn } from '@/lib/utils'
import { FilledField } from './filled-field'
import type { Clue } from './kept-practice'
import { roundFooter } from './question-stage'

const kinds = ['自己想', '四選一', '混著問'] as const
export type ClueKind = (typeof kinds)[number]
export type ClueChoice = { clue: Clue; label: string; kind: ClueKind; sample?: string; count?: number }

const mostChoicesAtOnce = 3
const chinese = /\p{Script=Han}/u

type ClueChoicesProps = { name: string; wordCount: number; choices: ClueChoice[]; startsWide: boolean; onChosen: (clue: Clue) => void }

export function ClueChoices({ name, wordCount, choices, startsWide, onChosen }: ClueChoicesProps) {
  const [showsAll, setShowsAll] = useState(startsWide || choices.length <= mostChoicesAtOnce)
  const [first, ...others] = choices
  const isLong = showsAll && choices.length > mostChoicesAtOnce
  const heading = useTopOfScreen()
  useEnterToStart(() => onChosen(first.clue))

  return (
    <>
      <div className={cn('flex flex-1 flex-col', showsAll && others.length > 0 && 'sideways:grid sideways:grid-cols-2')}>
        <FilledField className={cn(isLong && 'sideways:sticky sideways:top-0 sideways:self-start')}>
          <h1 ref={heading} tabIndex={-1} lang={chinese.test(name) ? undefined : 'en'} className="text-3xl leading-snug font-bold hyphens-auto wrap-anywhere text-balance outline-none">
            {name}
          </h1>
          <p className="mt-2 text-2xl">
            <span className={cn('mr-2 leading-none font-bold tabular-nums', isLong ? 'text-6xl' : 'text-[clamp(3.75rem,14dvh,7rem)]')}>{wordCount}</span>個
          </p>
          <h2 className="mt-4 text-lg text-muted-foreground short:mt-2">要怎麼練習？</h2>
        </FilledField>
        {showsAll && others.length > 0 && (
          <div className="space-y-6 px-5 py-6 short:py-3 sm:px-8">
            {kinds.map((kind) => (
              <Kind key={kind} kind={kind} choices={others.filter((choice) => choice.kind === kind)} onChosen={onChosen} />
            ))}
          </div>
        )}
      </div>
      <footer className={roundFooter}>
        {!showsAll && (
          <Button variant="ghost" className="mb-2 h-12 w-full text-base short:mb-0" onClick={() => setShowsAll(true)}>
            其他 {others.length} 種練法
            <ChevronDown aria-hidden className="size-5" />
          </Button>
        )}
        <Button className="h-auto min-h-16 w-full py-2 text-lg whitespace-normal sideways:min-h-12" onClick={() => onChosen(first.clue)}>
          {first.kind === '四選一' && '四選一，'}
          {first.label}
        </Button>
      </footer>
    </>
  )
}

function Kind({ kind, choices, onChosen }: { kind: ClueKind; choices: ClueChoice[]; onChosen: (clue: Clue) => void }) {
  if (choices.length === 0) return null
  return (
    <section>
      <h2 className="border-b pb-2 font-bold">{kind}</h2>
      <ul>
        {choices.map(({ clue, label, sample, count }) => (
          <li key={clue} className="border-b">
            <button type="button" className="flex min-h-13 w-full items-center gap-3 py-2 text-left text-lg outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50" onClick={() => onChosen(clue)}>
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
