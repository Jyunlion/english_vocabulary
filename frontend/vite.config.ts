import { promises as fs } from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'
import { brotliCompress, constants, gzip } from 'node:zlib'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

function nameLaterAssets(): Plugin {
  return {
    name: 'name-later-assets',
    transformIndexHtml: {
      order: 'post',
      handler: (_html, { bundle }) => {
        const later = Object.values(bundle ?? {}).filter((file) => file.type === 'chunk' && !file.isEntry)
        return [{ tag: 'meta', attrs: { name: 'later-assets', content: later.map(({ fileName }) => `/${fileName}`).join(' ') }, injectTo: 'head' }]
      },
    },
  }
}

function compressAssets(): Plugin {
  return {
    name: 'compress-assets',
    apply: 'build',
    async writeBundle({ dir = '' }, bundle) {
      const texts = Object.keys(bundle).filter((fileName) => /\.(js|css)$/.test(fileName)).map((fileName) => path.join(dir, fileName))
      await Promise.all(texts.map(async (file) => {
        const content = await fs.readFile(file)
        await fs.writeFile(`${file}.br`, await promisify(brotliCompress)(content, { params: { [constants.BROTLI_PARAM_SIZE_HINT]: content.length } }))
        await fs.writeFile(`${file}.gz`, await promisify(gzip)(content, { level: constants.Z_BEST_COMPRESSION }))
      }))
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), nameLaterAssets(), compressAssets()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  server: { proxy: { '/api': 'http://localhost:8080' } },
  test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}'], setupFiles: ['./src/test-setup.ts'] },
})
