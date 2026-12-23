import { useState, type FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api } from '@/lib/api'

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
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5">
      <h1 className="text-4xl font-bold">字彙</h1>
      <form onSubmit={submit} className="mt-8 space-y-3">
        <Label htmlFor="password" className="text-base">
          密碼
        </Label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          autoFocus
          className="h-12 md:text-base"
          value={password}
          aria-invalid={signIn.isError}
          aria-describedby={signIn.isError ? 'password-error' : undefined}
          onChange={(event) => setPassword(event.target.value)}
        />
        {signIn.isError && (
          <p id="password-error" role="alert" className="text-destructive">
            {signIn.error.message}
          </p>
        )}
        <Button type="submit" className="h-12 w-full text-base" disabled={signIn.isPending}>
          登入
        </Button>
      </form>
    </main>
  )
}
