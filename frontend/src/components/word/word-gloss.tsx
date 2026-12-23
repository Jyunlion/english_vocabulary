import { Button } from '@/components/ui/button'
import { ReadAloudButton } from '@/components/word/read-aloud-button'
import { SaveWord } from '@/components/word/save-word'
import { dictionaryForm, useGlosses } from '@/lib/glosses'
import { translateURL } from '@/lib/translate'
import { LookupPanel } from './lookup-panel'

const contraction = /[’']/

export function WordGloss({ word, meaning, sentence = '', onClose }: { word: string; meaning: string | null; sentence?: string; onClose: () => void }) {
  const glosses = useGlosses()
  return (
    <LookupPanel text={word} onClose={onClose}>
      <p className="text-lg">{meaning ?? '這個字沒有收錄意思，可能是人名、地名或比較少見的字。'}</p>
      <div className="flex flex-wrap gap-x-3 pb-2">
        <ReadAloudButton key={word} text={word} label="聽這個字" />
        {meaning === null && (
          <Button asChild variant="ghost" className="-ml-4 h-11 text-base text-muted-foreground">
            <a href={translateURL(word)} target="_blank" rel="noreferrer">
              用 Google 翻譯
            </a>
          </Button>
        )}
      </div>
      {!contraction.test(word) && <SaveWord key={`save-${word}`} term={dictionaryForm(glosses, word)} focus={word} meaning={meaning} sentence={sentence} />}
    </LookupPanel>
  )
}
