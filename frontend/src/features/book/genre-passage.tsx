import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { blocksOf, placesIn, type Block, type Genre, type Range, type Sheet } from './genre'
import { FieldRows, GenreSheet, SheetHeading, SpeakerName } from './genre-sheet'
import { speechClass } from './speech-class'

type PassageText = {
  texts: string[]
  evidence?: number | null
  textClass: (paragraph: number) => string
  renderText: (paragraph: number, range: Range) => ReactNode
  renderAfter?: (paragraphs: number[]) => ReactNode
}

const evidenceOnPaper = 'rounded-xs aria-[current]:bg-field aria-[current]:shadow-[0_0_0_0.5rem_var(--field)]'
const evidenceOnNotice = 'rounded-xs aria-[current]:bg-background aria-[current]:shadow-[0_0_0_0.5rem_var(--background)]'
const evidenceSpoken = 'aria-[current]:outline-3 aria-[current]:outline-foreground'

export function GenrePassage({ sheets, ...text }: PassageText & { sheets: Sheet[] }) {
  return sheets.map((sheet) => (
    <GenreSheet key={sheet.first} sheet={sheet}>
      {blocksOf(sheet).map((block) => (
        <PassageBlock key={block.first} block={block} genre={sheet.genre} {...text} />
      ))}
    </GenreSheet>
  ))
}

function PassageBlock({ block: { first, shapes, isOnEnvelope }, genre, texts, evidence, textClass, renderText, renderAfter }: PassageText & { block: Block; genre: Genre }) {
  const { heading, speaker } = shapes[0]
  const opening = placesIn(texts[first], shapes[0])
  const evidenceClass = genre === 'notice' ? evidenceOnNotice : evidenceOnPaper
  const isEvidence = (paragraph: number) => paragraph === evidence || undefined
  return (
    <div className={cn('pt-4', speaker && 'flex flex-col pt-3')}>
      {heading && <SheetHeading>{renderText(first, opening.heading)}</SheetHeading>}
      {speaker && <SpeakerName speaker={speaker} renderedTime={renderText(first, opening.time)}>{renderText(first, opening.speaker)}</SpeakerName>}
      <div className={speaker && cn(speechClass(speaker), evidenceSpoken)} aria-current={speaker && isEvidence(first)}>
        {shapes.map((shape, index) => {
          const paragraph = first + index
          const { fields, greeting, body, phrase, signature } = placesIn(texts[paragraph], shape)
          return (
            <div key={paragraph} aria-current={speaker ? undefined : isEvidence(paragraph)} className={cn(!speaker && evidenceClass, index > 0 && !isOnEnvelope && 'mt-3')}>
              <FieldRows fields={shape.fields} hasHeading={heading !== ''} isOnEnvelope={isOnEnvelope} isFirst={index === 0} isLast={index === shapes.length - 1} renderValue={(field) => renderText(paragraph, fields[field])} />
              {(shape.greeting || shape.body || shape.closing) && (
                <p lang="en" className={cn('text-lg wrap-anywhere', textClass(paragraph))}>
                  {shape.greeting && renderText(paragraph, greeting)}
                  {shape.greeting && shape.body && <br />}
                  {shape.body && renderText(paragraph, body)}
                  {shape.closing && (
                    <>
                      {renderText(paragraph, phrase)}
                      <br />
                      <span className="font-bold">{renderText(paragraph, signature)}</span>
                    </>
                  )}
                </p>
              )}
            </div>
          )
        })}
        {renderAfter?.(shapes.map((_, index) => first + index))}
      </div>
    </div>
  )
}
