const reviewsBetweenNewWords = 10
const newWordsAtOnce = 3

export type RoundMark = { isNew: boolean; isDone: boolean }

type Round = { done: number; reviews: number; newWords: number; steps: number }

export function roundMarks({ done, reviews, newWords, steps }: Round): RoundMark[] {
  const marks: boolean[] = []
  let [reviewsLeft, newLeft] = [reviews, newWords]
  while (reviewsLeft > 0 && newLeft > 0) {
    const [asked, shown] = [Math.min(reviewsLeft, reviewsBetweenNewWords), Math.min(newLeft, newWordsAtOnce)]
    marks.push(...Array<boolean>(asked).fill(false), ...Array<boolean>(shown).fill(true))
    reviewsLeft -= asked
    newLeft -= shown
  }
  marks.push(...Array<boolean>(reviewsLeft).fill(false), ...Array<boolean>(newLeft).fill(true))
  marks.push(...Array<boolean>(Math.max(steps - marks.length, 0)).fill(false))
  return [...Array.from({ length: done }, () => ({ isNew: false, isDone: true })), ...marks.map((isNew) => ({ isNew, isDone: false }))]
}
