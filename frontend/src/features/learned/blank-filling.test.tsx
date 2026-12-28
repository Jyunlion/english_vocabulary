import { render } from '@testing-library/react'
import { expect, test } from 'vitest'
import { BlankFilling } from './blank-filling'

test('the article before a blank does not give the answer away', () => {
  render(
    <BlankFilling
      title="段落填空"
      hint=""
      paragraphs={[[{ text: 'An owl made an ' }, { text: 'effort', blank: 0 }, { text: ' to land on a roof.' }]]}
      answers={[null]}
      optionsOf={() => []}
      onChanged={() => [null]}
      onChecked={() => undefined}
    />,
  )
  expect(document.body).toHaveTextContent('An owl made a(n) 1 to land on a roof.')
})
