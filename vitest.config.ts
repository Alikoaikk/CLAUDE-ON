import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url))

export default defineConfig({
  resolve: {
    alias: {
      '@web': r('./src/web'),
      '@cms': r('./src/cms'),
      '@shared': r('./src/shared'),
    },
  },
  test: {
    // the content pipeline runs in Node: the store needs a real filesystem
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
