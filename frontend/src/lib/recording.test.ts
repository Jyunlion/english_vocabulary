import { expect, test } from 'vitest'
import { cutClip, joinClips } from './recording'

const recording = { samples: Int16Array.from({ length: 100 }, (_, index) => index), sampleRate: 20 }

async function samplesOf(clip: Blob) {
  return [...new Int16Array((await clip.arrayBuffer()).slice(44))]
}

test('a clip keeps a little of the recording around it, so that a soft first or last sound is not cut off', async () => {
  const clip = cutClip(recording, { start: 2, end: 2.2 })
  const content = await clip.arrayBuffer()
  expect(new TextDecoder().decode(content.slice(0, 4))).toBe('RIFF')
  expect(new DataView(content).getUint32(40, true)).toBe(18)
  expect(await samplesOf(clip)).toEqual([37, 38, 39, 40, 41, 42, 43, 44, 45])
})

test('a clip at either end of the recording stays inside it', async () => {
  expect(await samplesOf(cutClip(recording, { start: 0, end: 0.1 }))).toEqual([0, 1, 2, 3])
  expect(await samplesOf(cutClip(recording, { start: 4.9, end: 5 }))).toEqual([95, 96, 97, 98, 99])
})

test('joined clips are each followed by a pause', async () => {
  const clip = joinClips(recording, [{ start: 2, end: 2.1 }, { start: 4.9, end: 5 }], 0.1)
  expect(await samplesOf(clip)).toEqual([37, 38, 39, 40, 41, 42, 43, 0, 0, 95, 96, 97, 98, 99, 0, 0])
})
