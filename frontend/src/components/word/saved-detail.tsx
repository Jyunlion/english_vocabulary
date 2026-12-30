import { AnswerSpot } from '@/components/word/answer-spot'
import { Highlighted } from '@/components/word/highlighted'
import { ReadAloudButton } from '@/components/word/read-aloud-button'
import { allMeanings, type Word } from '@/lib/book'

export function SavedDetail({ word: { headword, senses, examples } }: { word: Word }) {
  return (
    <div className="space-y-7">
      <div>
        <AnswerSpot>
          <p className="text-xl font-bold">{allMeanings(senses)}</p>
        </AnswerSpot>
        <ReadAloudButton text={headword} label="聽發音" />
      </div>
      {examples.map((example) => (
        <div key={example.text}>
          <p className="text-muted-foreground">在文章裡讀到的</p>
          <p lang="en" className="mt-1 text-lg leading-relaxed">
            <Highlighted example={example} />
          </p>
        </div>
      ))}
    </div>
  )
}
