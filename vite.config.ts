import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

/** Link previews need absolute image URLs. Vercel provides the production domain at build time. */
const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL
const absoluteOgImage = {
  name: 'absolute-og-image',
  transformIndexHtml: (html: string) =>
    domain ? html.replace('content="/og.png"', `content="https://${domain}/og.png"`) : html,
}

export default defineConfig({
  plugins: [react(), tailwindcss(), absoluteOgImage],
  worker: { format: 'es' },
  build: { chunkSizeWarningLimit: 1200 }, // MapLibre is one large, lazily loaded chunk
  test: { include: ['src/**/*.test.ts'] },
})
