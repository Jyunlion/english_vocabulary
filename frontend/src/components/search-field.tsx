import { useRef, type RefObject } from 'react'
import { Search, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

type SearchFieldProps = { label: string; placeholder: string; value: string; onChange: (text: string) => void; field?: RefObject<HTMLInputElement | null>; hasShortcut?: boolean; className?: string }

export function SearchField({ label, placeholder, value, onChange, field, hasShortcut = false, className }: SearchFieldProps) {
  const own = useRef<HTMLInputElement>(null)
  const input = field ?? own

  function clear() {
    onChange('')
    input.current?.focus()
  }

  return (
    <div className={cn('relative', className)}>
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" />
      <Input
        ref={input}
        type="search"
        aria-keyshortcuts={hasShortcut ? '/' : undefined}
        aria-label={label}
        placeholder={placeholder}
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        maxLength={50}
        className="h-12 pl-11 text-base not-placeholder-shown:pr-12 md:text-base [&::-webkit-search-cancel-button]:hidden"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {value !== '' && (
        <button type="button" aria-label="清除搜尋" onClick={clear} className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <X aria-hidden className="size-5" />
        </button>
      )}
    </div>
  )
}
