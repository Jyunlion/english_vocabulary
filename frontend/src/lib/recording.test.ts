import { expect, test } from 'vitest'
import { cutClip, joinClips } from './recording'

test('a clip holds only its own part of the recording', async () => {
  const samples = Int16Array.from({ length: 100 }, (_, index) => index)
  const clip = cutClip({ samples, sampleRate: 10 }, { start: 2, end: 2.5 })
  const content = await clip.arrayBuffer()
  expect(new TextDecoder().decode(content.slice(0, 4))).toBe('RIFF')
  expect(new DataView(content).getUint32(40, true)).toBe(10)
  expect([...new Int16Array(content.slice(44))]).toEqual([20, 21, 22, 23, 24])
})

test('joined clips are each followed by a pause', async () => {
  const samples = Int16Array.from({ length: 100 }, (_, index) => index)
  const clip = joinClips({ samples, sampleRate: 10 }, [{ start: 2, end: 2.2 }, { start: 5, end: 5.1 }], 0.2)
  expect([...new Int16Array((await clip.arrayBuffer()).slice(44))]).toEqual([20, 21, 0, 0, 50, 0, 0])
})
