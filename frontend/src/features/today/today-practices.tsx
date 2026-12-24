import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { fromToday, useReadings } from '@/features/book/api'
import { dayLabel } from '@/features/learned/day-label'
import { practicesToday, readingPath } from '@/features/learned/kept-practice'

const listNames: Record<string, string> = { forgotten: '常忘記的', lookalikes: '容易搞混的', 'near-synonyms': '意思相近的', 'word-forms': '選詞性', patterns: '選介系詞', collocations: '選搭配', recent: '最近學的', week: '最近 7 天忘過的', related: '衍生字和同義字', saved: '自己收的', affixes: '字首字根', exam: '小考答錯的', 'missed-uses': '上次答錯的', listening: '聽句子', 'mixed-uses': '混著考' }

export function TodayPractices({ date }: { date: string }) {
  const { data: readings } = useReadings()
  const practiced = practicesToday().flatMap(({ chosen, title, ...counts }) => {
    const reading = readings?.find(({ id }) => readingPath(id) === chosen)
    if (reading) return { path: `${chosen}/practice`, title: reading.title, lang: 'en', ...counts }
    if (title) return { path: `${chosen}/practice`, title, lang: chosen.endsWith('/related') ? undefined : 'en', ...counts }
    if (chosen.startsWith(readingPath(''))) return []
    return { path: `/practice/${chosen}`, title: listNames[chosen] ?? `${dayLabel(chosen, date)}學的`, lang: undefined, ...counts }
  })
  if (practiced.length === 0) return null
  return (
    <section>
      <h2 className="text-xl font-bold">今天的練習</h2>
      <ul className="mt-3 border-t">
        {practiced.map(({ path, title, lang, left, missed, scheduled }) => (
          <li key={path} className="border-b">
            <Link to={path} state={{ ...fromToday, showsFinished: left === 0 }} className="flex min-h-11 items-center gap-3 py-4 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <span className="flex-1">
                <span lang={lang} className="block text-lg font-bold">
                  {title}
                </span>
                {left > 0 ? `接著練習，還剩 ${left} 個` : `這一輪做完了，其中還不熟的有 ${missed} 個${scheduled ? '，明天會先複習' : ''}`}
              </span>
              <ChevronRight aria-hidden className="size-5 shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
