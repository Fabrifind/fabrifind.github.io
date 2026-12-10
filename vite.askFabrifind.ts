import { loadEnv, type Plugin, type Connect } from 'vite'
import { createAskHandler } from './server/ask/http.ts'

/**
 * Mounts Ask Fabrifind's API (server/ask/http.ts) at /api/ask-fabrifind on the Vite
 * dev server (`npm run dev`) and preview server (`npm run preview`).
 * ANTHROPIC_API_KEY comes from the shell or .env; it stays on the server.
 */
export function askFabrifind(): Plugin {
  const mount = (mode: string, use: Connect.Server['use'], logger: { info: (m: string) => void; error: (m: string) => void }) => {
    const env = loadEnv(mode, process.cwd(), '')
    for (const k of ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN'])
      if (env[k] && !process.env[k]) process.env[k] = env[k]
    const handle = createAskHandler(process.cwd(), logger)
    use('/api/ask-fabrifind', (req, res) => void handle(req, res))
  }
  return {
    name: 'ask-fabrifind',
    configureServer(server) {
      mount(server.config.mode, server.middlewares.use.bind(server.middlewares), {
        info: (m) => server.config.logger.info(m),
        error: (m) => server.config.logger.error(m),
      })
    },
    configurePreviewServer(server) {
      mount(server.config.mode, server.middlewares.use.bind(server.middlewares), {
        info: (m) => server.config.logger.info(m),
        error: (m) => server.config.logger.error(m),
      })
    },
  }
}
