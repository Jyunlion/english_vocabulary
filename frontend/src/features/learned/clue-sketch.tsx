import { Fragment, type ReactNode } from 'react'
import { BookOpen, Shuffle, Volume2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ClueExamples, Gapped } from './clue-examples'
import type { Clue } from './kept-practice'

type Sketch = { shown: ReactNode; answer: ReactNode }

function sketchOf(clue: Clue, examples: ClueExamples, asksParts: boolean): Sketch {
  switch (clue) {
    case 'mixed':
      return { shown: <MixedQuestions />, answer: <Shuffle className="size-[1.75em]" /> }
    case 'choice':
      return { shown: <English>{examples.spelling}</English>, answer: <Options /> }
    case 'parts':
      return { shown: <MeaningSide examples={examples} asksParts={asksParts} />, answer: <Letters /> }
    case 'sentence':
      return { shown: <Sentence words={examples.sentence} mark={<BookOpen className="size-[1.1em]" />} />, answer: <Letters /> }
    case 'new-sentence':
      return { shown: <Sentence words={examples.newSentence} mark={<NewMark />} />, answer: <Letters /> }
    case 'fill-in':
      return { shown: <Sentence words={examples.newSentence} mark={<NewMark />} />, answer: <Options /> }
    case 'preposition':
      return { shown: <Sentence words={examples.preposition} />, answer: <Options names={['in', 'on', 'at', 'to']} lang="en" /> }
    case 'collocation':
      return { shown: <Sentence words={examples.collocation} />, answer: <Options /> }
    case 'word-form':
      return { shown: <Sentence words={examples.wordForm} />, answer: <Options names={['名', '動', '形', '副']} /> }
    case 'sound':
      return { shown: <Volume2 className="size-[1.75em]" />, answer: <Letters /> }
    case 'heard-sentence':
      return { shown: <HeardSentence />, answer: <Options /> }
    default:
      return { shown: <English>{examples.spelling}</English>, answer: <MeaningLine /> }
  }
}

type ClueSketchProps = { clue: Clue; examples: ClueExamples; asksParts: boolean; isMain?: boolean }

export function ClueSketch({ clue, examples, asksParts, isMain = false }: ClueSketchProps) {
  const { shown, answer } = sketchOf(clue, examples, asksParts)
  return (
    <span aria-hidden className={cn('flex gap-1.5 leading-tight @max-[15rem]:flex-col', isMain ? 'min-h-18 text-xl short:min-h-14' : 'min-h-13 text-base')}>
      <span className={cn('flex min-w-0 flex-1 items-center rounded-md px-3 py-1.5', isMain ? 'bg-primary-foreground text-primary' : 'bg-field')}>{shown}</span>
      <span className={cn('flex w-25 shrink-0 items-center justify-center rounded-md border-2 border-dashed px-2 py-1.5 @max-[15rem]:min-h-11 @max-[15rem]:w-full', isMain ? 'border-primary-foreground/60' : 'border-muted-foreground/60')}>{answer}</span>
    </span>
  )
}

function English({ children }: { children: string }) {
  return (
    <span lang="en" className="min-w-0 text-[1.25em] font-bold hyphens-auto wrap-anywhere">
      {children}
    </span>
  )
}

function MeaningSide({ examples: { meaning, partMeanings, origin }, asksParts }: { examples: ClueExamples; asksParts: boolean }) {
  return (
    <span className="min-w-0">
      <span className="line-clamp-2 text-[1.125em] font-bold">{meaning}</span>
      {asksParts && origin && (
        <span lang="en" className="block text-sm wrap-anywhere">
          {origin}
        </span>
      )}
      {asksParts && !origin && partMeanings.length > 0 && <span className="line-clamp-1 text-sm">{partMeanings.join(' ＋ ')}</span>}
    </span>
  )
}

function Sentence({ words, mark }: { words: Gapped; mark?: ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      {mark && <span className="shrink-0">{mark}</span>}
      <span lang="en" className="min-w-0 leading-snug wrap-anywhere">
        {words.map((word, index) => (
          <Fragment key={index}>
            {index > 0 && !/^[.,!?;:'’]/.test(word ?? '') && ' '}
            {word ?? <span className="inline-block h-[1em] w-[2.5em] border-b-2 border-current align-baseline" />}
          </Fragment>
        ))}
      </span>
    </span>
  )
}

function NewMark() {
  return <span className="block rounded-sm border border-current px-1 text-sm font-bold">新</span>
}

function HeardSentence() {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <Volume2 className="size-[1.75em] shrink-0" />
      <span className="flex max-w-32 flex-1 gap-1">
        {['flex-2', 'flex-4', 'flex-1', 'flex-3'].map((width) => (
          <span key={width} className={cn('h-1.5 rounded-full bg-current opacity-40', width)} />
        ))}
      </span>
    </span>
  )
}

function MixedQuestions() {
  return (
    <span className="flex flex-wrap items-center gap-1 text-sm font-bold">
      <span lang="en" className="rounded-sm border border-current px-1 py-1">
        Abc
      </span>
      <span className="rounded-sm border border-current px-1 py-1">中文</span>
      <span className="rounded-sm border border-current px-1 py-1">
        <span className="inline-block h-[1em] w-[1.75em] border-b-2 border-current align-baseline" />
      </span>
    </span>
  )
}

function MeaningLine() {
  return <span className="w-full border-b-2 border-current pb-0.5 text-center text-base">意思？</span>
}

function Letters() {
  return (
    <span className="flex gap-1 self-center">
      {[0, 1, 2, 3, 4].map((letter) => (
        <span key={letter} className="h-5 w-3 border-b-2 border-current" />
      ))}
    </span>
  )
}

function Options({ names = ['', '', '', ''], lang }: { names?: string[]; lang?: string }) {
  return (
    <span lang={lang} className="grid w-full grid-cols-2 gap-1 text-sm">
      {names.map((name, index) => (
        <span key={index} className="flex h-5 items-center justify-center rounded-sm border border-current leading-none">
          {name || <span className="h-1 w-1/2 rounded-full bg-current opacity-40" />}
        </span>
      ))}
    </span>
  )
}
