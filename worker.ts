/**
 * The web app at Cloudflare: the sign-in gate in front of the files, and the
 * door to the API. The files are the build in dist/ (wrangler.jsonc).
 */
import { gate, type Credentials } from './gate'

interface Fetcher { fetch(request: Request): Promise<Response> }

interface Env extends Credentials {
  ASSETS: Fetcher
  /** The API's own Worker (petrovsco/tekio.api), called directly. */
  API: Fetcher
}

async function fileFor(request: Request, path: string, env: Env): Promise<Response> {
  const file = await env.ASSETS.fetch(request)
  // Vite puts a hash in the names under /assets/, so a file there never
  // changes. Only one that is there: for one that is gone the app's page
  // answers, and a browser must not keep that under the script's address.
  const isPage = file.headers.get('content-type')?.startsWith('text/html') ?? false
  if (!file.ok || isPage || !path.startsWith('/assets/')) return file
  const kept = new Response(file.body, file)
  kept.headers.set('Cache-Control', 'public, max-age=31536000, immutable')
  return kept
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (url.protocol === 'http:' && url.hostname !== 'localhost') {
      url.protocol = 'https:'
      return Response.redirect(url.href, 308)
    }
    // The API's addresses stay on this origin, so the app needs no CORS and
    // every address in use keeps working. Not gated (RFC 0094 step 2c): the
    // bearer token is the API's door, and a phone app has no cookie to show.
    if (url.pathname.startsWith('/api/')) return env.API.fetch(request)
    const found = (await gate(request, env)) ?? (await fileFor(request, url.pathname, env))
    // A copy, because the headers of a served file cannot be changed.
    const answer = new Response(found.body, found)
    answer.headers.set('X-Robots-Tag', 'noindex')
    answer.headers.set('Strict-Transport-Security', 'max-age=63072000')
    return answer
  },
}
