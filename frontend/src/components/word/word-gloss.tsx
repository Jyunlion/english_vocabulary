import { ReadAloudButton } from '@/components/word/read-aloud-button'
import { LookupPanel } from './lookup-panel'

export function WordGloss({ word, meaning, onClose }: { word: string; meaning: string; onClose: () => void }) {
  return (
    <LookupPanel text={word} onClose={onClose}>
      <p className="text-lg">{meaning}</p>
      <div className="pb-4">
        <ReadAloudButton key={word} text={word} label="聽這個字" />
      </div>
    </LookupPanel>
  )
}
