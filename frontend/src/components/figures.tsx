export type Figure = { count: number; name: string }

export function Figures({ spoken, figures }: { spoken: string; figures: Figure[] }) {
  return (
    <>
      <p className="sr-only">{spoken}</p>
      <ul aria-hidden className="flex flex-wrap gap-x-7 gap-y-3">
        {figures.map(({ count, name }) => (
          <li key={name}>
            <span className="block text-4xl leading-none font-bold tabular-nums">{count.toLocaleString('en-US')}</span>
            <span className="mt-1.5 block">{name}</span>
          </li>
        ))}
      </ul>
    </>
  )
}
