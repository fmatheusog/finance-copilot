import { createReadStream, existsSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Plugin } from 'vite'

/** Written by `pnpm demo:export`, from answers recorded in the live evaluation. */
const FILES = join(import.meta.dirname, '../../packages/evals/demo')

/**
 * Puts the recorded answers next to the page, only in the mode `demo`.
 *
 * They are not in the folder `public` because the local system also copies that one, and it
 * gets its answers from the API.
 */
export function demoFiles(): Plugin {
  return {
    name: 'demo-files',

    // `vite --mode demo`: reads each file when the page asks for it.
    configureServer(server) {
      server.middlewares.use('/demo', (request, response, next) => {
        const name = request.url?.match(/^\/(index|answers\/[a-z0-9-]+)\.json$/)?.[0]
        if (!name || !existsSync(join(FILES, name))) return next()
        response.setHeader('Content-Type', 'application/json')
        createReadStream(join(FILES, name)).pipe(response)
      })
    },

    // `vite build --mode demo`: adds them to the built site.
    async generateBundle() {
      const names = await readdir(FILES, { recursive: true })
      for (const name of names.filter((name) => name.endsWith('.json'))) {
        this.emitFile({
          type: 'asset',
          fileName: `demo/${name.replaceAll('\\', '/')}`,
          source: await readFile(join(FILES, name)),
        })
      }
    },
  }
}
