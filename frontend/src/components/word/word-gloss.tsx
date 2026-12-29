import { ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ReadAloudButton } from '@/components/word/read-aloud-button'
import { KeepWord } from '@/components/word/keep-word'
import { dictionaryForm, useGlosses } from '@/lib/glosses'
import { senseHere, sensesOf, sentenceWith, withoutLoneQuotes, type Passage } from '@/lib/sense-here'
import { translateURL } from '@/lib/translate'
import { LookupPanel } from './lookup-panel'
import { SentencesUsing } from './sentences-using'
import { SplitWord } from './split-word'

const contraction = /[’']/

type Props = { word: string; meaning: string | null; passage: Passage; cardId?: number; onBookWord?: (headword: string) => void; onClose: () => void }

export function WordGloss({ word, meaning, passage, cardId, onBookWord, onClose }: Props) {
  const glosses = useGlosses()
  const here = meaning && senseHere(word, meaning, passage)
  return (
    <LookupPanel text={word} onClose={onClose}>
      {here ? (
        <p className="text-lg">
          <strong>{here}</strong>
          <span className="block text-base text-muted-foreground">其他意思：{otherSenses(meaning, here)}</span>
        </p>
      ) : (
        <p className="text-lg">{meaning ?? '這個字沒有收錄意思，可能是人名、地名或比較少見的字。'}</p>
      )}
      <div className="flex flex-wrap gap-x-3 pb-2">
        <ReadAloudButton key={word} text={word} label="聽這個字" />
        {meaning === null && (
          <Button asChild variant="ghost" className="-ml-3 h-11 text-base text-muted-foreground">
            <a href={translateURL(word)} target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden />
              用 Google 翻譯
            </a>
          </Button>
        )}
      </div>
      {!contraction.test(word) && <KeepWord key={`save-${word}`} term={dictionaryForm(glosses, word)} focus={word} meaning={here ? `${here}；${otherSenses(meaning, here)}` : meaning} sentence={withoutLoneQuotes(sentenceWith(passage.text, word))} onBookWord={onBookWord} />}
      <SplitWord word={word} />
      <SentencesUsing word={word} seen={passage.text} cardId={cardId} isDense className="mt-1 border-t pt-4 pb-2" />
    </LookupPanel>
  )
}

function otherSenses(meaning: string, here: string) {
  return sensesOf(meaning)
    .filter((sense) => sense !== here)
    .join('；')
}
