import { useState, type FocusEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import type { Word } from '@/lib/book'
import { usePairing } from '@/lib/use-pairing'

const mostOffered = 5

type Offered = Pick<Word, 'id' | 'headword' | 'senses'>

function showResultsBelow({ currentTarget }: FocusEvent<HTMLInputElement>) {
  currentTarget.closest('label')?.scrollIntoView?.({ block: 'start' })
}

export function AddPair({ word, paired }: { word: Word; paired: number[] }) {
  const [text, setText] = useState<string | null>(null)
  const typed = text?.trim() ?? ''
  const pairing = usePairing(word.id)
  const found = useQuery({
    queryKey: ['sections', 'search', typed],
    queryFn: () => api<{ words: Offered[] }>(`/words?q=${encodeURIComponent(typed)}`),
    enabled: typed.length > 1,
  })
  if (text === null) {
    return (
      <Button variant="ghost" className="-ml-3 h-auto min-h-11 max-w-full text-left text-base whitespace-normal" onClick={() => setText('')}>
        <Plus aria-hidden className="size-5" />
        加一個我會搞混的單字
      </Button>
    )
  }
  const offered = found.data?.words.filter(({ id }) => id !== word.id && !paired.includes(id)).slice(0, mostOffered) ?? []
  const error = pairing.error ?? found.error
  return (
    <div>
      <label className="block scroll-mt-4">
        和哪個單字搞混？
        <Input
          autoFocus
          type="search"
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          maxLength={50}
          placeholder="輸入英文或中文"
          className="mt-2 h-12 text-base md:text-base"
          value={text}
          onFocus={showResultsBelow}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      {found.isSuccess && offered.length === 0 && <p className="mt-3">這本書裡找不到別的單字符合「{typed}」。</p>}
      {offered.length > 0 && (
        <ul className="mt-2 divide-y">
          {offered.map(({ id, headword, senses }) => (
            <li key={id}>
              <button
                type="button"
                className="flex min-h-11 w-full items-center gap-3 py-2 text-left outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
                disabled={pairing.isPending}
                onClick={() => pairing.mutate({ otherId: id, method: 'PUT' }, { onSuccess: () => setText(null) })}
              >
                <span className="flex-1">
                  <span lang="en" className="mr-2 font-bold">
                    {headword}
                  </span>
                  {senses[0]?.meaning}
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  <Plus aria-hidden className="size-4" />
                  加入
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Button variant="outline" className="mt-3 h-11 px-4 text-base" onClick={() => setText(null)}>
        取消
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-destructive">
          {error.message}
        </p>
      )}
    </div>
  )
}
