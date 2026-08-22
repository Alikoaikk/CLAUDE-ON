import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { cmsPlugins } from './scripts/cms-api.mjs'

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  // cmsPlugins: the content virtual module (published pages only — drafts and
  // hidden sections never reach the public bundle) plus the dev-only write
  // path, which serves /api/cms/* while `npm run dev` runs — the CMS store
  // needs a filesystem, and a static SPA has no server.
  plugins: [react(), tailwindcss(), ...cmsPlugins()],
  resolve: {
    alias: {
      '@web': r('./src/web'),
      '@cms': r('./src/cms'),
      '@shared': r('./src/shared'),
    },
  },
})
