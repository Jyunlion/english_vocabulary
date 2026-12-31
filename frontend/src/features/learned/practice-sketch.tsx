import { ArrowRight, Dices, Volume2 } from 'lucide-react'

function Blank({ letters = 1 }: { letters?: number }) {
  return (
    <span className="flex gap-0.5">
      {Array.from({ length: letters }, (_, index) => (
        <span key={index} className={`h-[1.1em] border-b-2 border-foreground ${letters > 1 ? 'w-2' : 'w-5 @max-[20rem]:w-4'}`} />
      ))}
    </span>
  )
}

function Either({ children: [first, second] }: { children: [string, string] }) {
  return (
    <span className="ml-1 whitespace-nowrap @max-[20rem]:ml-0">
      {first} <span className="font-normal text-muted-foreground">/</span> {second}
    </span>
  )
}

const Unknown = () => <span className="text-muted-foreground">= ?</span>
const Leads = () => <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" />
const waves = ['h-1.5', 'h-3', 'h-4', 'h-2', 'h-3']

const sketches = {
  mixed: (
    <>
      <Dices className="size-5 shrink-0" />
      n. <span className="text-muted-foreground">·</span> in <span className="text-muted-foreground">·</span> ≈
    </>
  ),
  wordForm: (
    <>
      a <Blank />
      <Either>{['n.', 'v.']}</Either>
    </>
  ),
  preposition: (
    <>
      sit <Blank />
      <Either>{['on', 'in']}</Either>
    </>
  ),
  collocation: (
    <>
      <Blank /> tea
      <Either>{['make', 'do']}</Either>
    </>
  ),
  nearSynonym: (
    <>
      big <span className="text-lg leading-none text-muted-foreground">≈</span> large
    </>
  ),
  listening: (
    <>
      <Volume2 className="size-5 shrink-0" />
      <span className="flex items-center gap-0.5">
        {waves.map((height, index) => (
          <span key={index} className={`w-0.5 bg-foreground ${height}`} />
        ))}
      </span>
      <Blank />
    </>
  ),
  recall: (
    <>
      <span lang="zh-TW">貓</span>
      <Leads />
      <Blank letters={3} />
    </>
  ),
  related: (
    <>
      warm
      <Leads />
      warmth
    </>
  ),
  affix: (
    <>
      <span className="text-prefix">un-</span>
      <Unknown />
    </>
  ),
  beyond: (
    <>
      <span>
        <span className="text-prefix">un</span>zip
      </span>
      <Unknown />
    </>
  ),
}

export type SketchName = keyof typeof sketches

export function PracticeSketch({ of }: { of: SketchName }) {
  return (
    <span aria-hidden lang="en" className="flex h-6 items-center gap-1 font-bold whitespace-nowrap @max-[20rem]:text-sm @min-[36rem]:@max-[39rem]:text-sm">
      {sketches[of]}
    </span>
  )
}
