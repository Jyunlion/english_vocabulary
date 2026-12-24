export function RightAnswer({ term, meaning = '' }: { term: string; meaning?: string }) {
  return (
    <p className="mb-3 text-lg">
      正確答案：
      <span lang="en" className="mr-3 font-bold break-words">
        {term}
      </span>
      {meaning}
    </p>
  )
}
