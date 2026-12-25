const meanings = ['燈塔', '地毯', '雨傘', '湯匙', '鋼琴', '蠟燭', '圍巾', '郵票', '風箏', '枕頭']
const silentFrameCount = 80
const silentFrameBytes = 417
const silentFrameHeader = [0xff, 0xfb, 0x90, 0xc0]

export const derivatives = ['蘋果', '桌子', '河流', '天空', '石頭'].map((meaning, index) => ({ term: `derived${String.fromCharCode(97 + index)}`, meaning }))

const words = meanings.map((meaning, index) => {
  const headword = `sample${String.fromCharCode(97 + index)}`
  return {
    headword,
    page: index + 1,
    track: 1,
    pronunciations: ['sæmpl̩'],
    audio: { start: 0.2, end: 0.7 },
    parts: [{ form: headword, meaning: 'sample', kind: 'root' }],
    senses: [{ partOfSpeech: '名', meaning }],
    related: derivatives.slice(index, index + 1).map((derivative) => ({ relation: 'derivative', partOfSpeech: '名', ...derivative })),
    examples: [{ text: `This is ${headword}.`, translation: `這是${meaning}。`, focus: [headword], audio: { start: 1, end: 1.5 } }],
  }
})

const content = {
  sections: [{ part: 1, group: '測試字首', affix: 'sample-', variants: [], meaning: 'for tests', words }],
  readings: [
    {
      title: 'Five Samples',
      translation: '五個樣本',
      page: 5,
      extra: true,
      paragraphs: [{ text: 'I found samplea on the table.', translation: '我在桌上找到樣本。', focus: ['samplea'] }],
      questions: [
        { question: 'Where was the sample?', answer: 'On the table', distractors: ['In a bag', 'Under a chair', 'Behind the door'], paragraph: 1, explanation: '文章說在桌上找到。' },
      ],
      gaps: [
        { paragraph: 1, answer: 'found', distractors: ['find', 'finding', 'finds'], explanation: '說的是已經發生的事，用過去式。' },
        { paragraph: 1, answer: 'on', distractors: ['of', 'to', 'at'], explanation: '在桌面上用 on。' },
      ],
    },
    {
      title: 'Later Samples',
      translation: '後面的樣本',
      page: 9,
      extra: true,
      paragraphs: [{ text: 'I kept samplec in a box.', translation: '我把樣本放在盒子裡。', focus: ['samplec'] }],
    },
    ...[3, 9].map((page, index) => ({
      title: `The Sample ${index + 1}: A Door`,
      translation: `樣本 ${index + 1}：一扇門（連載）`,
      page,
      extra: true,
      paragraphs: [{ text: 'The door was open.', translation: '門開著。', focus: [] }],
    })),
  ],
}

function silentRecording() {
  const frame = Buffer.alloc(silentFrameBytes)
  frame.set(silentFrameHeader)
  return Buffer.concat(Array.from({ length: silentFrameCount }, () => frame))
}

export const files = [
  { name: 'words.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(content)) },
  { name: '001.mp3', mimeType: 'audio/mpeg', buffer: silentRecording() },
]
