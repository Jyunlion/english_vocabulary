import { render } from '@testing-library/react'
import { expect, test } from 'vitest'
import { TimeSpent } from './time-spent'

test('the time spent is given in total and for each question, unless it was too short to mean anything', () => {
  expect(render(<TimeSpent seconds={200} count={4} unit="格" />).container).toHaveTextContent(/平均一格.*50 秒.*多益閱讀.*45 秒/)
  expect(render(<TimeSpent seconds={240} count={3} unit="題" />).container).toHaveTextContent(/平均一題.*1 分 20 秒/)
  expect(render(<TimeSpent seconds={240} count={3} unit="題" isForPleasure />).container).not.toHaveTextContent('多益')
  expect(render(<TimeSpent seconds={2} count={3} unit="題" />).container).toBeEmptyDOMElement()
})
