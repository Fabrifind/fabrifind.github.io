/**
 * Production server: the built site (dist/index.html) plus Ask Fabrifind's API.
 *
 *   npm run serve        (builds, then runs this on PORT, default 8080)
 *
 * Reads ANTHROPIC_API_KEY from the environment or a .env file next to package.json.
 */
import { createServer } from 'node:http'
import { readFileSync, existsSync, statSync, createReadStream } from 'node:fs'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createAskHandler } from './ask/http.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
try {
  process.loadEnvFile(`${root}.env`)
} catch {
  /* no .env: rely on the environment */
}

const page = `${root}dist/index.html`
if (!existsSync(page)) {
  console.error('dist/index.html is missing: run `npm run build` first.')
  process.exit(1)
}
const html = readFileSync(page)
const ask = createAskHandler(root)
const MOUNT = '/api/ask-fabrifind'

const dist = resolve(root, 'dist')
const TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
}
/**
 * For an image URL: the file inside dist/, or 'missing'. null for any other URL.
 * Never anything outside dist/.
 */
function staticFile(url: string): string | 'missing' | null {
  let path: string
  try {
    path = decodeURIComponent(new URL(url, 'http://x').pathname)
  } catch {
    return null
  }
  const file = resolve(dist, `.${path}`)
  if (!(extname(file) in TYPES)) return null
  if (!file.startsWith(dist + sep)) return 'missing'
  try {
    return statSync(file).isFile() ? file : 'missing'
  } catch {
    return 'missing'
  }
}

createServer((req, res) => {
  const url = req.url ?? '/'
  if (url === MOUNT || url.startsWith(`${MOUNT}/`) || url.startsWith(`${MOUNT}?`)) {
    req.url = url.slice(MOUNT.length) || '/'
    return void ask(req, res)
  }
  if (url.startsWith('/api/')) {
    res.writeHead(404).end()
    return
  }
  // photos copied from public/ (materials/, tryon/, curtain/) are real files in dist/
  const file = staticFile(url)
  if (file === 'missing') {
    res.writeHead(404).end()
    return
  }
  if (file) {
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)], 'Cache-Control': 'public, max-age=3600' })
    createReadStream(file).pipe(res)
    return
  }
  // everything else is the single self-contained page; the router handles every path
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
  res.end(html)
}).listen(Number(process.env.PORT) || 8080, () => {
  console.log(`Fabrifind on http://localhost:${Number(process.env.PORT) || 8080}`)
})
