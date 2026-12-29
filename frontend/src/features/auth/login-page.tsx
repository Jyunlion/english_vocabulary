import { useState, type FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { fittingHeadword } from '@/components/word/headword-size'
import { WordParts } from '@/components/word/word-parts'
import { api } from '@/lib/api'
import type { WordPart } from '@/lib/book'
import { fieldAtTop } from '@/lib/screen-top'
import { cn } from '@/lib/utils'

const opening = 'unforgettable'
const openingParts: WordPart[] = [
  { form: 'un', meaning: '不', kind: 'prefix' },
  { form: 'forget', meaning: '忘記', kind: 'root' },
  { form: 'able', meaning: '能…的', kind: 'suffix' },
]

export function LoginPage({ onSignedIn }: { onSignedIn: () => void }) {
  const [password, setPassword] = useState('')
  const signIn = useMutation({
    mutationFn: () => api('/session', 'POST', { password }),
    onSuccess: onSignedIn,
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    if (password) signIn.mutate()
  }

  return (
    <main ref={fieldAtTop} className="min-h-dvh bg-field">
      <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-6 sm:justify-center sm:px-8 lg:max-w-5xl">
        <h1 className="text-2xl font-bold">字彙</h1>
        <OpeningWord />
        <form onSubmit={submit} className="mt-[clamp(1.25rem,5dvh,3rem)] max-w-md">
          <Label htmlFor="password" className="text-base">
            密碼
          </Label>
          <div className="mt-2 flex gap-2">
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              enterKeyHint="go"
              autoFocus
              className="h-14 min-w-0 flex-1 bg-background md:text-base"
              value={password}
              aria-invalid={signIn.isError}
              aria-describedby={signIn.isError ? 'password-error' : undefined}
              onChange={(event) => setPassword(event.target.value)}
            />
            <Button type="submit" className="h-14 px-6 text-lg" disabled={signIn.isPending}>
              登入
            </Button>
          </div>
          {signIn.isError && (
            <p id="password-error" role="alert" className="mt-3 text-destructive">
              {signIn.error.message}
            </p>
          )}
        </form>
      </div>
    </main>
  )
}

function OpeningWord() {
  const fitting = fittingHeadword(opening, 'front')
  return (
    <div aria-hidden className="@container mt-[clamp(1rem,5dvh,3rem)]">
      <p lang="en" style={fitting.style} className={cn(fitting.className, 'lg:[--largest:min(9rem,20dvh)]')}>
        {opening}
      </p>
      <p className="mt-3 text-2xl font-bold">忘不了的</p>
      <div className="mt-4 [@media(max-height:26rem)]:hidden">
        <WordParts parts={openingParts} headword={openingParts.map(({ form }) => form).join('')} />
      </div>
    </div>
  )
}
