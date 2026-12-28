import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { KeptDetails } from '@/components/kept-details'
import { fromToday, useReadings } from '@/features/book/api'
import { dayLabel } from '@/features/learned/day-label'
import { startedClozes } from '@/features/learned/cloze'
import { startedGaps } from '@/features/learned/gaps'
import { practicesToday, readingPath } from '@/features/learned/kept-practice'
import { startedQuestions } from '@/features/learned/kept-questions'

const listNames: Record<string, string> = { forgotten: '常忘記的', lookalikes: '容易搞混的', 'near-synonyms': '意思相近的', 'word-forms': '選詞性', patterns: '選介系詞', collocations: '選搭配', firm: '看中文想英文', recent: '最近學的', week: '最近 7 天忘過的', related: '衍生字和同義字', beyond: '猜書外的字', saved: '自己收的', affixes: '字首字根', exam: '小考答錯的', 'missed-uses': '上次答錯的', listening: '聽句子', 'mixed-uses': '混著考' }

const listed = 2

export function TodayPractices({ date }: { date: string }) {
  const { data: readings } = useReadings()
  const started = [
    ...startedQuestions().map((quiz) => ({ ...quiz, page: 'questions', progress: `閱讀測驗做到一半，還剩 ${quiz.left} 題` })),
    ...startedGaps().map((quiz) => ({ ...quiz, page: 'gaps', progress: describeBlanks('段落填空', quiz.left) })),
    ...startedClozes().map((quiz) => ({ ...quiz, page: 'cloze', progress: describeBlanks('文意選填', quiz.left) })),
  ].flatMap(({ readingId, page, progress }) => {
    const reading = readings?.find(({ id }) => id === readingId)
    return reading ? [{ path: `${readingPath(readingId)}/${page}`, title: reading.title, lang: 'en', progress }] : []
  })
  const practiced = practicesToday().flatMap(({ chosen, title, left, missed, scheduled }) => {
    const counts = { showsFinished: left === 0, progress: left > 0 ? `接著練習，還剩 ${left} 個` : `這一輪做完了，其中還不熟的有 ${missed} 個${scheduled ? '，明天會先複習' : ''}` }
    const reading = readings?.find(({ id }) => readingPath(id) === chosen)
    if (reading) return { path: `${chosen}/practice`, title: reading.title, lang: 'en', ...counts }
    if (title) return { path: `${chosen}/practice`, title, lang: chosen.endsWith('/related') ? undefined : 'en', ...counts }
    if (chosen.startsWith(readingPath(''))) return []
    return { path: `/practice/${chosen}`, title: listNames[chosen] ?? `${dayLabel(chosen, date)}學的`, lang: undefined, ...counts }
  })
  if (practiced.length + started.length === 0) return null
  const latestFirst = [...started, ...practiced.toReversed()]
  const folded = latestFirst.slice(listed)
  return (
    <section>
      <h2 className="text-xl font-bold">今天的練習</h2>
      <ul className="mt-3 border-t">
        {latestFirst.slice(0, listed).map((practice) => (
          <PracticeRow key={practice.path} {...practice} />
        ))}
      </ul>
      {folded.length > 0 && (
        <KeptDetails
          name="earlier practices"
          summary={
            <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              更早的 {folded.length} 個，不做也沒關係
            </summary>
          }
        >
          <ul className="mt-1 border-t">
            {folded.map((practice) => (
              <PracticeRow key={practice.path} {...practice} />
            ))}
          </ul>
        </KeptDetails>
      )}
    </section>
  )
}

function describeBlanks(name: string, left: number) {
  return left > 0 ? `${name}做到一半，還剩 ${left} 格` : `${name}都填了，還沒對答案`
}

type PracticeRowProps = { path: string; title: string; lang?: string; progress: string; showsFinished?: boolean }

function PracticeRow({ path, title, lang, progress, showsFinished = false }: PracticeRowProps) {
  return (
    <li className="border-b">
      <Link to={path} state={{ ...fromToday, showsFinished }} className="flex min-h-11 items-center gap-3 py-4 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <span className="flex-1">
          <span lang={lang} className="block text-lg font-bold">
            {title}
          </span>
          {progress}
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0" />
      </Link>
    </li>
  )
}
