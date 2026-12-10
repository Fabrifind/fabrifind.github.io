import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { copyFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { askFabrifind } from './vite.askFabrifind'

// Where the site lives on its server. '/' for local work and a domain root;
// GitHub Pages serves a project at /<repo-name>/, so `npm run build:github`
// sets BASE_PATH=/fabrifind/ (change it in package.json if the repo is named differently).
// Images are addressed from here by src/assetUrl.ts, so they load on every route.
const base = (process.env.BASE_PATH || '/').replace(/\/?$/, '/')

/**
 * GitHub Pages has no "send every path to index.html" setting, but it shows
 * 404.html for any path it doesn't know. A copy of the page there means opening
 * or refreshing /fabrifind/material/linen still loads the site.
 */
function pages404(): Plugin {
  let outDir = 'dist'
  return {
    name: 'pages-404',
    apply: 'build',
    configResolved(c) {
      outDir = resolve(c.root, c.build.outDir)
    },
    closeBundle() {
      copyFileSync(resolve(outDir, 'index.html'), resolve(outDir, '404.html'))
    },
  }
}

// The build is one self-contained dist/index.html (scripts and styles inlined;
// photos are copied next to it from public/) so it also works when opened from disk.
// During development, `npm run dev` serves the source with HMR and opens the
// browser; dist/ is only written by `npm run build`.
export default defineConfig({
  base,
  // askFabrifind: the dev server's Claude-backed /api/ask-fabrifind (see vite.askFabrifind.ts)
  plugins: [react(), viteSingleFile(), askFabrifind(), pages404()],
  // vite-plugin-singlefile pins `base` (and so import.meta.env.BASE_URL) to './' so it can
  // inline the scripts, which made photo paths relative and broke them on deep routes.
  // The app reads the real site base from here instead (see src/assetUrl.ts).
  define: {
    'import.meta.env.VITE_SITE_BASE': JSON.stringify(base),
  },
  server: {
    open: true,
  },
})
