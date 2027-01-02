import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import { expect, it, onTestFinished } from 'vitest'
import { registerWebApp } from './web-app.ts'

/** Serves a small folder with the same structure as the real build. */
async function start() {
  const folder = await mkdtemp(join(tmpdir(), 'web-'))
  await mkdir(join(folder, 'assets'))
  await writeFile(join(folder, 'index.html'), '<title>Finance Copilot</title>')
  await writeFile(join(folder, 'assets', 'index-abc.js'), 'export {}')
  const app = Fastify()
  await registerWebApp(app, folder)
  onTestFinished(async () => {
    await app.close()
    await rm(folder, { recursive: true })
  })
  return app
}

it('serves the page with a policy that only allows this server', async () => {
  const response = await (await start()).inject('/')
  expect(response.body).toContain('Finance Copilot')
  const policy = String(response.headers['content-security-policy'])
  expect(policy).toContain("default-src 'none'")
  expect(policy).toContain("script-src 'self'")
  expect(policy).not.toMatch(/unsafe|http/)
})

// With the opposite rule, a browser would keep the page of an older version.
it('keeps only the files that have a version in their name', async () => {
  const app = await start()
  const cacheOf = async (url: string) => (await app.inject(url)).headers['cache-control']
  expect(await cacheOf('/')).toBe('no-cache')
  expect(await cacheOf('/assets/index-abc.js')).toContain('immutable')
})

it('does not serve files outside the folder', async () => {
  const response = await (await start()).inject('/..%2f..%2fpackage.json')
  expect(response.statusCode).toBeGreaterThanOrEqual(400)
})
