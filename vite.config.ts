import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { cmsApi } from './scripts/cms-api.mjs'

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  // cmsApi is the dev-only write path: the CMS store needs a filesystem, and a
  // static SPA has no server. It serves /api/cms/* while `npm run dev` runs.
  plugins: [react(), tailwindcss(), cmsApi()],
  resolve: {
    alias: {
      '@web': r('./src/web'),
      '@cms': r('./src/cms'),
      '@shared': r('./src/shared'),
    },
  },
})
