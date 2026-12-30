import type { ReactNode } from 'react'
import { StartsOpenContext } from '@/lib/starts-open'
import { useIsWide } from '@/lib/use-is-wide'
import { cn } from '@/lib/utils'

type Props<T> = { words: T[]; isSplit?: boolean; className?: string; children: (word: T) => ReactNode }

export function WordColumns<T extends { id: number }>({ words, isSplit = true, className, children }: Props<T>) {
  const isWide = useIsWide()
  const half = Math.ceil(words.length / 2)
  const columns = isWide && isSplit && words.length > 1 ? [words.slice(0, half), words.slice(half)] : [words]
  return (
    <div className={cn(columns.length > 1 ? 'grid grid-cols-2 items-start gap-x-10 xl:gap-x-14' : 'max-w-[39.5rem]', className)}>
      {columns.map((column, index) => (
        <ul key={index} className="border-t">
          {column.map((word) => (
            <li key={word.id} className="border-b">
              <StartsOpenContext value={isWide && words.length === 1}>{children(word)}</StartsOpenContext>
            </li>
          ))}
        </ul>
      ))}
    </div>
  )
}
