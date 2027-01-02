/** Settings of the API, read once from the environment. */
export interface Config {
  host: string
  port: number
  /** Key that signs the session cookie. */
  sessionSecret: string
  /** Without a key, only the recorded samples are available. */
  geminiApiKey: string | undefined
  /** Names that a browser can use to reach this server. See `local-only.ts`. */
  allowedHosts: readonly string[]
  /** Folder of the built web app. During development, Vite serves it instead. */
  webDirectory: string | undefined
}

/** Only for local use. The Ansible playbook always sets its own. */
const LOCAL_SECRET = 'local-session-secret-not-for-servers'

export function readConfig(env: NodeJS.ProcessEnv): Config {
  const port = Number(env.PORT ?? 4131)
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`PORT must be a port number, but it is "${env.PORT}"`)
  }
  // An empty value is common in .env and Compose files, and means the same as no value.
  const sessionSecret = env.SESSION_SECRET || LOCAL_SECRET
  if (sessionSecret.length < 32) throw new Error('SESSION_SECRET needs at least 32 characters')
  return {
    host: env.HOST ?? '127.0.0.1',
    port,
    sessionSecret,
    geminiApiKey: env.GEMINI_API_KEY || undefined,
    allowedHosts: ['localhost', '127.0.0.1'],
    webDirectory: env.WEB_DIRECTORY || undefined,
  }
}
