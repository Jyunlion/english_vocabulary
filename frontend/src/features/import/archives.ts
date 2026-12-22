import type { Unzipped } from 'fflate'

export async function openArchives(files: File[]) {
  const opened: File[] = []
  const broken: string[] = []
  for (const file of files) {
    if (!/\.zip$/i.test(file.name)) {
      opened.push(file)
      continue
    }
    try {
      opened.push(...toFiles(await extract(file)))
    } catch {
      broken.push(file.name)
    }
  }
  return { files: opened, broken }
}

async function extract(archive: File) {
  const { unzip } = await import('fflate')
  const content = new Uint8Array(await archive.arrayBuffer())
  return new Promise<Unzipped>((resolve, reject) =>
    unzip(content, { filter: ({ name }) => !isHidden(name) }, (error, entries) => (error ? reject(error) : resolve(entries))),
  )
}

function toFiles(entries: Unzipped) {
  return Object.entries(entries).map(([path, content]) => new File([content as Uint8Array<ArrayBuffer>], fileName(path)))
}

function isHidden(path: string) {
  return path.endsWith('/') || path.startsWith('__MACOSX/') || fileName(path).startsWith('.')
}

function fileName(path: string) {
  return path.slice(path.lastIndexOf('/') + 1)
}
