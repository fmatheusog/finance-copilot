/**
 * Build of the web app, in two versions of the same code:
 *
 * - `vite build`: the local system, served next to the API.
 * - `vite build --mode demo`: the static demo on GitHub Pages, which reads recorded files.
 */
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { demoFiles } from './demo-files.ts'

export default defineConfig(({ command, mode, isPreview }) => ({
  // GitHub Pages serves the demo in a folder with the name of the repository.
  base: mode === 'demo' && (command === 'build' || isPreview) ? '/finance-copilot/' : '/',
  // Each version has its folder, so that both can exist at the same time.
  build: { outDir: mode === 'demo' ? 'dist-demo' : 'dist' },
  plugins: [react(), tailwindcss(), ...(mode === 'demo' ? [demoFiles()] : [])],
  server: {
    host: '127.0.0.1',
    port: 4130,
    strictPort: true,
    // The API refuses requests whose `Host` is not this machine (docs/architecture.md), so
    // the proxy must pass on the one that the browser sent.
    proxy: { '/api': { target: 'http://127.0.0.1:4131', changeOrigin: false } },
  },
}))
