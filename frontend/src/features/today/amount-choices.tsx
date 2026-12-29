import { cn } from '@/lib/utils'
import { SettingFold } from './setting-row'

export type AmountChoice = { count: number; outcome?: string; share?: number; minutes: number }

type AmountChoicesProps = { name: string; title: string; heading?: string; choices: AmountChoice[]; chosen: number; startsOpen?: boolean; onChange: (count: number) => void }

export function AmountChoices({ name, title, heading, choices, chosen, startsOpen, onChange }: AmountChoicesProps) {
  return (
    <SettingFold title={title} value={`${chosen} 個`} startsOpen={startsOpen}>
      <fieldset aria-label={title}>
        <div aria-hidden className={cn(columns, 'border-b pb-1 text-sm text-muted-foreground')}>
          <span />
          <span>{heading}</span>
          <span className="text-right whitespace-nowrap">每天最多</span>
        </div>
        {choices.map(({ count, outcome, share, minutes }) => (
          <label
            key={count}
            className={cn(columns, 'min-h-12 cursor-pointer items-center border-b py-1.5 hover:bg-muted relative has-checked:bg-field has-checked:font-bold has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50')}
          >
            <input
              type="radio"
              name={name}
              className="peer absolute inset-0 cursor-pointer opacity-0"
              aria-label={`${title} ${[`${count} 個`, outcome && `${spoken(outcome, heading)}`, `每天最多 ${minutes} 分鐘`].filter(Boolean).join('，')}`}
              checked={count === chosen}
              onChange={() => onChange(count)}
            />
            <span className="flex min-h-9 items-center justify-center border whitespace-nowrap tabular-nums peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground">{count} 個</span>
            <span className="tabular-nums">
              {outcome}
              {share !== undefined && <span aria-hidden className="mt-1 block h-1.5 bg-foreground" style={{ width: `${100 * share}%` }} />}
            </span>
            <span className="text-right whitespace-nowrap tabular-nums">{minutes} 分鐘</span>
          </label>
        ))}
      </fieldset>
    </SettingFold>
  )
}

function spoken(outcome: string, heading = '') {
  if (outcome.startsWith('約')) return `${heading}${outcome}`
  return /^\d|^三年/.test(outcome) ? `${outcome}${heading}` : outcome
}

const columns = 'grid grid-cols-[3.5rem_1fr_3.75rem] gap-x-2 px-1 sm:grid-cols-[4rem_1fr_4.25rem] sm:gap-x-3 sm:px-2'
