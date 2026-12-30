import type { ReactNode } from 'react'
import { Mail, Pin } from 'lucide-react'
import type { Field, Sheet } from './genre'

type Props = { sheet: Sheet; children: ReactNode }

export function GenreSheet({ sheet: { genre, envelope }, children }: Props) {
  if (genre === 'letter') {
    return (
      <div className="my-6 border border-foreground/40 px-4 pb-5 sm:px-7">
        <div aria-hidden className="-mx-4 bg-field px-4 py-3 sm:-mx-7 sm:px-7">
          <Mail className="mb-1 size-6" />
          {envelope.map((field) => (
            <FieldRow key={field.label} field={field}>
              {field.value}
            </FieldRow>
          ))}
        </div>
        {children}
      </div>
    )
  }
  if (genre === 'notice') {
    return (
      <div className="relative mt-10 mb-6 border-6 border-double border-foreground/70 bg-field px-4 pt-3 pb-5 sm:px-7">
        <span aria-hidden className="absolute -top-5 left-1/2 grid size-9 -translate-x-1/2 place-items-center rounded-full bg-foreground text-background">
          <Pin className="size-5" fill="currentColor" />
        </span>
        {children}
      </div>
    )
  }
  return <div className={genre === 'dialogue' ? 'flex flex-col pt-3' : undefined}>{children}</div>
}

export function FieldRow({ field, children }: { field: Field; children: ReactNode }) {
  return (
    <p lang="en" className="flex gap-3 leading-relaxed">
      <span className="w-16 shrink-0 text-muted-foreground">
        {field.label}
        <span className="sr-only">: </span>
      </span>
      <span className="min-w-0 font-bold wrap-anywhere">{children}</span>
    </p>
  )
}
