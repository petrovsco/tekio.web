import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import pkg from './package.json'

// `npm run dev` sends /api to a deployed API (RFC 0116): the API lives in
// petrovsco/tekio now. VITE_API_ORIGIN picks which one; staging's by default.
// It writes to the shared database, as staging itself does.
const apiOrigin = (mode: string) =>
  loadEnv(mode, process.cwd(), 'VITE_').VITE_API_ORIGIN || 'https://stg-api.tekio.fyi'

export default defineConfig(({ mode }) => ({
  // roadmap 049 — the running app says which version it is, so a release can be
  // verified by opening it. Baked in at build time; no network call.
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  server: {
    proxy: { '/api': { target: apiOrigin(mode), changeOrigin: true } },
  },
  plugins: [
    react(),
    tailwindcss(),
    // Inject <meta name="robots" content="noindex"> at build time when VITE_NOINDEX=true
    {
      name: 'inject-noindex',
      transformIndexHtml(html: string) {
        if (process.env.VITE_NOINDEX === 'true') {
          return html.replace(
            '</head>',
            '  <meta name="robots" content="noindex,nofollow">\n  </head>'
          )
        }
        return html
      },
    },
  ],
}))
