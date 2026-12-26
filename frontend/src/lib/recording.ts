import type { Clip } from '@/lib/book'

export type Recording = { samples: Int16Array<ArrayBuffer>; sampleRate: number }

const decodedSampleRate = 32_000
const wavHeaderBytes = 44
const loudest = 0x7fff
const secondsBefore = 0.15
const secondsAfter = 0.1

export async function decodeRecording(content: ArrayBuffer): Promise<Recording> {
  const decoded = await new OfflineAudioContext(1, 1, decodedSampleRate).decodeAudioData(content)
  const channels = Array.from({ length: decoded.numberOfChannels }, (_, index) => decoded.getChannelData(index))
  const samples = new Int16Array(decoded.length)
  for (let i = 0; i < samples.length; i++) {
    let sum = 0
    for (const channel of channels) sum += channel[i]
    samples[i] = Math.max(-1, Math.min(1, sum / channels.length)) * loudest
  }
  return { samples, sampleRate: decoded.sampleRate }
}

export function cutClip(recording: Recording, clip: Clip) {
  return toWav(samplesAround(recording, clip), recording.sampleRate)
}

export function joinClips(recording: Recording, clips: Clip[], pauseSeconds: number) {
  const { sampleRate } = recording
  const parts = clips.map((clip) => samplesAround(recording, clip))
  const pause = Math.round(pauseSeconds * sampleRate)
  const joined = new Int16Array(parts.reduce((length, part) => length + part.length + pause, 0))
  let offset = 0
  for (const part of parts) {
    joined.set(part, offset)
    offset += part.length + pause
  }
  return toWav(joined, sampleRate)
}

function samplesAround({ samples, sampleRate }: Recording, { start, end }: Clip) {
  const first = Math.max(0, Math.round((start - secondsBefore) * sampleRate))
  return samples.subarray(first, Math.round((end + secondsAfter) * sampleRate))
}

export function silence() {
  return toWav(new Int16Array(decodedSampleRate / 20), decodedSampleRate)
}

function toWav(samples: Int16Array<ArrayBuffer>, sampleRate: number) {
  const header = new DataView(new ArrayBuffer(wavHeaderBytes))
  const text = (offset: number, value: string) => [...value].forEach((letter, index) => header.setUint8(offset + index, letter.charCodeAt(0)))
  text(0, 'RIFF')
  header.setUint32(4, wavHeaderBytes - 8 + samples.byteLength, true)
  text(8, 'WAVEfmt ')
  header.setUint32(16, 16, true)
  header.setUint16(20, 1, true)
  header.setUint16(22, 1, true)
  header.setUint32(24, sampleRate, true)
  header.setUint32(28, sampleRate * 2, true)
  header.setUint16(32, 2, true)
  header.setUint16(34, 16, true)
  text(36, 'data')
  header.setUint32(40, samples.byteLength, true)
  return new Blob([header, samples], { type: 'audio/wav' })
}
