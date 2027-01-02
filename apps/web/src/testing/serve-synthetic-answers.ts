import type { Plugin } from 'vite'
import { eventsOf, STATUS, SYNTHETIC_ANSWERS } from './synthetic-answers.ts'

/**
 * Serves the synthetic answers as if they were the files of the demo, so that the page can
 * be developed without the API and before the first recordings.
 *
 * It exists only in the development server. A build without recordings says that they are
 * missing, and never falls back to these.
 */
export function serveSyntheticAnswers(): Plugin {
  return {
    name: 'synthetic-answers',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/demo', (request, response, next) => {
        const id = request.url?.match(/^\/answers\/(.+)\.json$/)?.[1]
        const isIndex = request.url === '/index.json'
        if (!isIndex && !id) return next()
        const content = id
          ? { events: eventsOf(id) }
          : { ...STATUS, samples: SYNTHETIC_ANSWERS.map(({ sample }) => sample) }
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(content))
      })
    },
  }
}
