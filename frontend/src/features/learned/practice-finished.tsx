import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import type { StudiedWord } from '@/features/book/api'
import { allMeanings } from '@/lib/book'
import { useWayBack } from '@/lib/use-way-back'
import { useReviewTomorrow } from './api'
import { useBeyondWords } from './beyond-words'
import { readingPath } from './kept-practice'
import { usePaths, weakestUse } from './use-results'
import { UseStandings } from './use-standings'

type FinishedProps = { total: number; missed: StudiedWord[]; noteOf: (word: StudiedWord) => ReactNode; leaveTo: string; asksUse: boolean; isGuessing: boolean; clue: string | null; canSchedule: boolean; isRepeat: boolean; isScheduled: boolean; onScheduled: () => void; onRepeat: (missed: StudiedWord[]) => void }

export function PracticeFinished({ total, missed, noteOf, leaveTo, asksUse, isGuessing, clue, canSchedule, isRepeat, isScheduled, onScheduled, onRepeat }: FinishedProps) {
  const verb = isGuessing ? '猜對' : '記得'
  const goBack = useWayBack(leaveTo)
  const weakest = asksUse && total > 0 ? weakestUse() : undefined
  const missedInBook = missed.filter(({ isSaved }) => !isSaved)
  const review = useReviewTomorrow(onScheduled)
  const isAskedForTomorrow = isScheduled || review.isSuccess
  return (
    <section className="mx-5 mt-6 mb-10 bg-field px-5 py-10 sm:mx-8 sm:px-8">
      <h1 className="text-3xl font-bold">{total > 0 ? '練習完了' : isGuessing ? '目前沒有猜得出來的字' : '沒有可以練習的單字'}</h1>
      {total > 0 && (
        <p className="mt-3 text-lg">
          {missed.length === 0 ? `${total} 個都一次就${verb}。` : `${total} 個裡，一次就${verb} ${total - missed.length} 個。${isGuessing ? '沒猜對' : '還不熟'}的是：`}
        </p>
      )}
      {missed.length > 0 && (
        <ul className="mt-3 divide-y border-y border-foreground/20">
          {missed.map((word) => (
            <li key={word.id} className="py-2">
              <span lang="en" className="mr-3 text-lg font-bold break-words">
                {word.headword}
              </span>
              {allMeanings(word.senses)}
              {noteOf(word)}
            </li>
          ))}
        </ul>
      )}
      <p role="status" className="mt-3">
        {asksUse ? (missed.length > 0 ? '答錯的，明天做完今天的份後會用同一種題目再考一次。' : '練習不影響原本的複習安排，該複習時還是會出現。') : isAskedForTomorrow ? '好，明天會先複習這幾個。答錯表示還不熟，先不算記牢。' : canSchedule ? '練習不影響原本的複習安排，該複習時還是會出現。' : isRepeat ? `剛看過答案，這次${verb}的不算，下次練習會再出現。` : `一次就${verb}的過一個月再問一次，${isGuessing ? '沒猜對' : '還不熟'}的下次練習就會再出現。`}
      </p>
      {isGuessing && total > 0 && <GuessedSoFar />}
      {asksUse && total > 0 && <UseStandings className="mt-5" />}
      {review.error && (
        <p role="alert" className="mt-3 text-destructive">
          {review.error.message}
        </p>
      )}
      <div className="mt-7 flex flex-wrap gap-3">
        {missed.length > 0 && (
          <Button className="h-auto min-h-14 max-w-full px-8 py-3 text-lg whitespace-normal" onClick={() => onRepeat(missed)}>
            再練這 {missed.length} 個
          </Button>
        )}
        {weakest && weakest.clue !== clue && (
          <Button asChild variant="outline" className="h-auto min-h-14 max-w-full px-8 py-3 text-lg whitespace-normal">
            <Link to={usePaths[weakest.clue]}>練錯得最多的：{weakest.name}</Link>
          </Button>
        )}
        {canSchedule && missedInBook.length > 0 && !isAskedForTomorrow && (
          <Button variant="outline" className="h-auto min-h-14 max-w-full px-8 py-3 text-lg whitespace-normal" disabled={review.isPending} onClick={() => review.mutate(missedInBook.map(({ id }) => id))}>
            明天複習這 {missedInBook.length} 個
          </Button>
        )}
        <Button asChild variant={missed.length > 0 ? 'outline' : 'default'} className="h-auto min-h-14 max-w-full px-8 py-3 text-lg whitespace-normal">
          <Link to="/">回到今天</Link>
        </Button>
        {leaveTo !== '/' && (
          <Button asChild variant="outline" className="h-auto min-h-14 max-w-full px-8 py-3 text-lg whitespace-normal">
            <Link to={leaveTo} onClick={goBack}>{leaveTo === '/learned' ? '練別組' : leaveTo === '/calendar' ? '回到學習紀錄' : leaveTo === '/affixes' ? '回到一覽表' : leaveTo === '/exam' ? '回到小考' : leaveTo.startsWith(readingPath('')) ? '回到短文' : '回到這一組'}</Link>
          </Button>
        )}
      </div>
    </section>
  )
}

function GuessedSoFar() {
  const { data, isFetching } = useBeyondWords()
  return <p className="mt-3 min-h-7 text-lg">{!isFetching && data && data.guessed > 0 && `到現在總共猜對 ${data.guessed} 個沒背過的字。`}</p>
}
