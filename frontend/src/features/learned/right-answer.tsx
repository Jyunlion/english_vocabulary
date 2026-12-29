import { Check } from 'lucide-react'

export function RightAnswer({ term, meaning = '' }: { term: string; meaning?: string }) {
  return (
    <p className="mb-3 flex items-start gap-2 text-lg">
      <Check aria-hidden className="mt-1 size-5 shrink-0" strokeWidth={3} />
      <span className="min-w-0">
        <span className="sr-only">正確答案：</span>
        <span lang="en" className="mr-3 font-bold break-words">
          {term}
        </span>
        {meaning}
      </span>
    </p>
  )
}

export function SpokenRightAnswer({ term }: { term: string }) {
  return (
    <p className="sr-only">
      <span>正確答案：</span>
      <span lang="en">{term}</span>
    </p>
  )
}
