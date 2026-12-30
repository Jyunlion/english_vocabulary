import { expect, test } from 'vitest'
import type { Reading } from './api'
import { paragraphNames, withShownParagraphs } from './shown-paragraphs'

const header = 'From: Ada Moor. To: Mr. Finch. Subject: Kites'

function readingOf(kind: string, texts: string[], paragraph = 1, explanation = '') {
  const paragraphs = texts.map((text) => ({ text, translation: '', focus: null }))
  const asked = { answer: 'a', distractors: ['b', 'c', 'd'], paragraph, explanation }
  return { translation: kind && `標題（${kind}）`, own: false, paragraphs, questions: [{ question: 'Why?', ...asked }], gaps: [asked] } as unknown as Reading
}

function explained(kind: string, texts: string[], paragraph: number, explanation: string) {
  const { questions = [], gaps = [] } = withShownParagraphs(readingOf(kind, texts, paragraph, explanation))
  expect(gaps[0].explanation).toBe(questions[0].explanation)
  expect(questions[0].paragraph).toBe(paragraph)
  return questions[0].explanation
}

const letter = [header, 'Dear Mr. Finch, The kite flew away.', 'Please send another one.', 'I will pay on Friday.']

test('the header of a letter is not counted when an explanation names a paragraph', () => {
  expect(explained('電子郵件', letter, 2, '第二段說風箏飛走了。')).toBe('第一段說風箏飛走了。')
  expect(explained('電子郵件', letter, 4, '第三、四段說要再寄，星期五付錢。')).toBe('第二、三段說要再寄，星期五付錢。')
  expect(explained('電子郵件', letter, 3, '第 3 段請他再寄；第二段說原因。')).toBe('第 2 段請他再寄；第一段說原因。')
  expect(explained('電子郵件', letter, 1, '第一段寫了主旨。')).toBe('信頭寫了主旨。')
})

test('a greeting or a signature of its own is not counted either, as they are drawn with the text', () => {
  const texts = [header, 'Dear Mr. Finch,', 'The kite flew away.', 'Please send another one.', 'Best regards, Ada Moor']
  expect(explained('電子郵件', texts, 4, '第四段請他再寄。')).toBe('第二段請他再寄。')
  expect(paragraphNames(readingOf('電子郵件', texts))).toEqual(['信頭', '稱呼', '第 1 段', '第 2 段', '署名'])
})

test('the list of who came to a meeting is a header too', () => {
  const texts = ['Meeting notes, June 8. Present: Ada, Ben. Topic: Kites', 'Ada said the kites are late.', 'Ben will call the shop.']
  expect(explained('會議紀錄', texts, 2, '第二段說風箏還沒到。')).toBe('第一段說風箏還沒到。')
  expect(paragraphNames(readingOf('會議紀錄', texts))).toEqual(['開頭', '第 1 段', '第 2 段'])
})

test('numbers that do not name a paragraph, or already name the one shown, stay', () => {
  expect(explained('電子郵件', letter, 3, '最後才說第二次要面試，第三天寄出，走第二段路。')).toBe('最後才說第二次要面試，第三天寄出，走第二段路。')
  expect(explained('電子郵件', letter, 4, '最後一段說星期五付錢。')).toBe('最後一段說星期五付錢。')
  expect(explained('電子郵件', letter, 3, '第二段請他再寄。')).toBe('第二段請他再寄。')
  expect(explained('電子郵件', letter, 4, '第九段沒有寫。')).toBe('第九段沒有寫。')
})

test('a text whose first paragraph is shown as one keeps every number', () => {
  expect(explained('公告', ['The pool is closed.', 'It opens on Monday.'], 2, '第二段說星期一開。')).toBe('第二段說星期一開。')
  expect(explained('連載', ['The story so far: A door closed.', 'It opened.'], 2, '第二段說門開了。')).toBe('第二段說門開了。')
  expect(paragraphNames(readingOf('連載', ['The story so far: A door closed.', 'It opened.']))).toEqual(['前情提要', '第 2 段'])
})
