import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { Clue } from './kept-practice'

export type ClueChoice = { clue: Clue; label: string }

const mostChoicesAtOnce = 3
const firstChoices = 1

type ClueChoicesProps = { choices: ClueChoice[]; startsWide: boolean; onChosen: (clue: Clue) => void }

export function ClueChoices({ choices, startsWide, onChosen }: ClueChoicesProps) {
  const [showsAll, setShowsAll] = useState(startsWide || choices.length <= mostChoicesAtOnce)
  const shown = showsAll ? choices : choices.slice(0, firstChoices)
  return (
    <>
      <h1 className="text-3xl font-bold">{showsAll ? '要怎麼練習？' : '開始練習'}</h1>
      <div className="mt-7 grid grid-cols-[minmax(0,1fr)] gap-3">
        {shown.map(({ clue, label }, index) => (
          <Button key={clue} variant={index === 0 ? 'default' : 'outline'} className="h-auto min-h-14 py-2 text-lg whitespace-normal" onClick={() => onChosen(clue)}>
            {label}
          </Button>
        ))}
        {!showsAll && (
          <Button variant="ghost" className="h-12 text-base" onClick={() => setShowsAll(true)}>
            其他 {choices.length - firstChoices} 種練法
          </Button>
        )}
      </div>
    </>
  )
}
