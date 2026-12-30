import path from 'node:path'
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

export default defineConfig({
  plugins: [react(), tailwindcss(), nameLaterAssets()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  server: { proxy: { '/api': 'http://localhost:8080' } },
  test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}'], setupFiles: ['./src/test-setup.ts'] },
})
