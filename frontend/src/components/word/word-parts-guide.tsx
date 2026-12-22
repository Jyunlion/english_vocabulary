import { useEffect, useState } from 'react'

const seenKey = 'word-parts-guide-seen'

const kinds = [
  { name: '字首', color: 'text-prefix', example: 'un', about: '放在最前面，改變後面的意思，例如 un 是「不」。' },
  { name: '字根', color: 'text-root-part', example: 'help', about: '單字的主要意思，例如 help 是「幫助」。' },
  { name: '字尾', color: 'text-suffix', example: 'ful', about: '放在最後，多半決定詞性，例如 ful 是形容詞。' },
]

export function WordPartsGuide({ opens }: { opens?: 'always' | 'first-time' }) {
  const [isOpen] = useState(() => opens === 'always' || (opens === 'first-time' && localStorage.getItem(seenKey) === null))
  useEffect(() => {
    if (opens === 'first-time') localStorage.setItem(seenKey, 'yes')
  }, [opens])
  return (
    <details open={isOpen || undefined}>
      <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        字首、字根、字尾是什麼？
      </summary>
      <dl className="space-y-1 pb-2">
        {kinds.map(({ name, color, about }) => (
          <div key={name} className="flex gap-3">
            <dt className={`shrink-0 font-bold ${color}`}>{name}</dt>
            <dd>{about}</dd>
          </div>
        ))}
      </dl>
      <p className="pb-2">
        <span lang="en" className="font-bold">
          {kinds.map(({ example, color }) => (
            <span key={example} className={color}>
              {example}
            </span>
          ))}
        </span>{' '}
        合起來是「沒有幫助的」。記住一個字首或字根，看到生字就比較猜得出意思。
      </p>
    </details>
  )
}
