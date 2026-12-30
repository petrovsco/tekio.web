/**
 * Vercel Edge Middleware: the sign-in gate (gate.ts) and the door to the API.
 * It goes together with the Vercel project; at Cloudflare worker.ts does this.
 *
 * Env vars (set in Vercel dashboard — no VITE_ prefix, server-side only):
 *   API_ORIGIN           where /api/* goes; by default api.tekio.fyi in
 *                        production and stg-api.tekio.fyi elsewhere
 *   BASIC_AUTH_ENABLED   "true" to show login gate
 *   BASIC_AUTH_USER      Username
 *   BASIC_AUTH_PASSWORD  Password
 */
import { next, rewrite } from '@vercel/edge'
import { gate } from './gate.js'

const apiOrigin = () =>
  process.env.API_ORIGIN ||
  (process.env.VERCEL_ENV === 'production' ? 'https://api.tekio.fyi' : 'https://stg-api.tekio.fyi')

export default async function middleware(request: Request): Promise<Response> {
  const url = new URL(request.url)
  // Not gated (RFC 0094 step 2c): the bearer token is the API's door.
  if (url.pathname.startsWith('/api/')) return rewrite(new URL(url.pathname + url.search, apiOrigin()))
  if (process.env.BASIC_AUTH_ENABLED !== 'true') return next()
  return (await gate(request, process.env)) ?? next()
}
