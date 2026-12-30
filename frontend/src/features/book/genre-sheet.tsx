import type { ReactNode } from 'react'
import { Mail, Pin } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Field, Sheet, Speaker } from './genre'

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
      <div className="relative mt-10 mb-6 border-6 border-double border-foreground/70 bg-field [--blank:var(--background)] px-4 pt-3 pb-5 sm:px-7">
        <span aria-hidden className="absolute -top-5 left-1/2 grid size-9 -translate-x-1/2 place-items-center rounded-full bg-foreground text-background">
          <Pin className="size-5" fill="currentColor" />
        </span>
        {children}
      </div>
    )
  }
  return <div className={genre === 'dialogue' ? 'flex flex-col pt-3' : undefined}>{children}</div>
}

function FieldRow({ field, children }: { field: Field; children: ReactNode }) {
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

export function SheetHeading({ children }: { children: ReactNode }) {
  return (
    <p lang="en" className="pb-3 text-lg leading-snug font-bold wrap-anywhere">
      {children}
    </p>
  )
}

export function SpeakerName({ speaker: { time, isOnRight }, renderedTime = time, children }: { speaker: Speaker; renderedTime?: ReactNode; children: ReactNode }) {
  return (
    <p lang="en" className={cn('px-1 pb-1 text-sm font-bold', isOnRight && 'self-end')}>
      {children}
      {time && <span className="ml-2 font-normal text-muted-foreground">{renderedTime}</span>}
      <span className="sr-only">: </span>
    </p>
  )
}

type FieldRowsProps = { fields: Field[]; hasHeading: boolean; isOnEnvelope: boolean; isFirst: boolean; isLast: boolean; renderValue: (index: number) => ReactNode }

export function FieldRows({ fields, hasHeading, isOnEnvelope, isFirst, isLast, renderValue }: FieldRowsProps) {
  if (fields.length === 0) return null
  return (
    <div className={cn(isLast && 'pb-3', !hasHeading && '-mx-4 bg-field px-4 [--blank:var(--background)] sm:-mx-7 sm:px-7', !hasHeading && isFirst && '-mt-4', !hasHeading && !isOnEnvelope && 'mb-3')}>
      {fields.map((field, index) => (
        <FieldRow key={field.label} field={field}>
          {renderValue(index)}
        </FieldRow>
      ))}
    </div>
  )
}
