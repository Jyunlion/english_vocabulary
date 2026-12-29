import { cn } from '@/lib/utils'

export type AmountChoice = { count: number; outcome?: string; share?: number; minutes: number }

type AmountChoicesProps = { name: string; title: string; heading?: string; choices: AmountChoice[]; chosen: number; onChange: (count: number) => void }

export function AmountChoices({ name, title, heading, choices, chosen, onChange }: AmountChoicesProps) {
  return (
    <fieldset>
      <legend className="w-full border-b pb-2 font-bold">{title}</legend>
      <div aria-hidden className={cn(columns, 'pt-2 text-sm text-muted-foreground')}>
        <span className="col-span-2" />
        <span>{heading}</span>
        <span className="text-right whitespace-nowrap">一輪最多</span>
      </div>
      {choices.map(({ count, outcome, share, minutes }) => (
        <label
          key={count}
          className={cn(columns, 'min-h-12 cursor-pointer items-center border-b py-1.5 hover:bg-muted has-checked:bg-field has-checked:font-bold has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50')}
        >
          <input
            type="radio"
            name={name}
            className="size-5 accent-foreground outline-none"
            aria-label={`${title} ${[`${count} 個`, outcome && `${spoken(outcome, heading)}`, `一輪最多 ${minutes} 分鐘`].filter(Boolean).join('，')}`}
            checked={count === chosen}
            onChange={() => onChange(count)}
          />
          <span className="whitespace-nowrap tabular-nums">{count} 個</span>
          <span className="tabular-nums">
            {outcome}
            {share !== undefined && <span aria-hidden className="mt-1 block h-1.5 bg-foreground" style={{ width: `${100 * share}%` }} />}
          </span>
          <span className="text-right whitespace-nowrap tabular-nums">{minutes} 分鐘</span>
        </label>
      ))}
    </fieldset>
  )
}

function spoken(outcome: string, heading = '') {
  if (outcome.startsWith('約')) return `${heading}${outcome}`
  return /^\d|^三年/.test(outcome) ? `${outcome}${heading}` : outcome
}

const columns = 'grid grid-cols-[1.25rem_3.25rem_1fr_4.25rem] gap-x-3 px-2'
