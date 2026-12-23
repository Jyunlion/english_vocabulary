import { strToU8, zipSync } from 'fflate'
import { expect, test } from 'vitest'
import { openArchives } from './archives'

test('archives are replaced by the files inside them', async () => {
  const content = zipSync({
    'words/01.json': strToU8('{"sections":[]}'),
    'words/.DS_Store': strToU8('x'),
    '__MACOSX/words/01.json': strToU8('x'),
    '012.mp3': strToU8('ID3'),
  })
  const archive = new File([content as Uint8Array<ArrayBuffer>], 'words.ZIP')
  const { files, broken } = await openArchives([new File(['ID3'], '001.mp3'), archive, new File(['not a zip'], 'bad.zip')])
  expect(files.map(({ name }) => name)).toEqual(['001.mp3', '01.json', '012.mp3'])
  expect(await files[1].text()).toBe('{"sections":[]}')
  expect(broken).toEqual(['bad.zip'])
})
