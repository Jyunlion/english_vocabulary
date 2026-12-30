import { AnswerSpot } from '@/components/word/answer-spot'
import { AffixSample } from '@/components/word/affix-sample'
import { allMeanings, type AffixDetail as Affix, type Word } from '@/lib/book'

type Listed = NonNullable<Word['listedAffix']>

export function AffixDetail({ word: { senses, listedAffix } }: { word: Word }) {
  if (!listedAffix) return null
  return (
    <div>
      <AnswerSpot>
        <p className="text-xl font-bold">{allMeanings(senses)}</p>
      </AnswerSpot>
      <AffixExplanation affix={listedAffix} />
    </div>
  )
}

export function AffixExplanation({ affix }: { affix: Listed }) {
  const { variants, meaning, sample, sameSpelling } = affix
  const used = variantInSample(affix)
  return (
    <div>
      <p lang="en" className="mt-1 text-lg">
        {meaning}
      </p>
      <AffixSample sample={sample} />
      {variants.length > 0 && (
        <p className="mt-3 text-muted-foreground">
          也會寫成 <span lang="en">{variants.join(', ')}</span>
          {used && (
            <>
              ，例字用的是 <span lang="en">{used}</span>
            </>
          )}
        </p>
      )}
      {sameSpelling.map(({ spelling, affix: other, meaning: otherMeaning }) => (
        <p key={other} className="mt-1 text-muted-foreground">
          <span lang="en">{other}</span>（{otherMeaning}）{spelling === other.replaceAll('-', '') ? '拼法很像，別弄混' : <>有時也寫成 <span lang="en">{spelling}</span></>}。
        </p>
      ))}
    </div>
  )
}

function variantInSample({ variants, sample }: Affix) {
  const forms = sample.parts.map(({ form }) => form.replace(/\(.*\)/, ''))
  return variants.find((variant) => forms.includes(variant.replaceAll('-', '')))
}
