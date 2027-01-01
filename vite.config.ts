import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import pkg from './package.json'

// `npm run dev` sends /api to a deployed API (RFC 0116): the API lives in
// petrovsco/tekio now. VITE_API_ORIGIN picks which one; staging's by default.
// It writes to the shared database, as staging itself does.
const apiOrigin = (mode: string) =>
  loadEnv(mode, process.cwd(), 'VITE_').VITE_API_ORIGIN || 'https://stg-api.tekio.fyi'

// The API takes a sign-in only from the app's own https address (RFC 0119), so
// a request this page made to itself goes on under staging's. Another site's
// keeps its own address, and is refused as it would be there. An API run on
// this computer names the same address in SIGNIN_ORIGINS.
const APP = 'https://stg-app.tekio.fyi'

export default defineConfig(({ mode }) => ({
  // roadmap 049 — the running app says which version it is, so a release can be
  // verified by opening it. Baked in at build time; no network call.
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  server: {
    proxy: {
      '/api': {
        target: apiOrigin(mode),
        changeOrigin: true,
        configure: proxy => proxy.on('proxyReq', (out, req) => {
          if (req.headers.origin === `http://${req.headers.host}`) out.setHeader('origin', APP)
        }),
      },
    },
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
