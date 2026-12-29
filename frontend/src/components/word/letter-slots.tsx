import { Fragment } from 'react'

const letter = /\p{L}/u

export function LetterSlots({ text }: { text: string }) {
  const letters = [...text].filter((character) => letter.test(character))
  return (
    <span role="img" lang="en" aria-label={`空格，${text[0]} 開頭，${letters.length} 個字母`} className="inline-flex items-end gap-[0.12em] align-baseline leading-tight font-bold whitespace-nowrap">
      {[...text].map((character, index) => (
        <Fragment key={index}>
          {letter.test(character) ? <span className="inline-block h-[1.3em] w-[0.55em] border-b-2 border-foreground text-center">{index === 0 && character}</span> : <span className="w-[0.4em] text-center">{character}</span>}
        </Fragment>
      ))}
    </span>
  )
}
