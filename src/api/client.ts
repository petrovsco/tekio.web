// The API's typed calls (RFC 0094): every path, parameter, body and answer is
// typed from ./schema.ts, which `npm run api:types` writes from the API's own
// description.
import createFetchClient from 'openapi-fetch'
import type { paths } from './schema'

interface ClientOptions {
  /** Where the API is served from, e.g. `https://app.tekio.fyi`; paths carry `/api`. */
  baseUrl: string
  /** The signed-in person's access token, asked for on each call. */
  token: () => string | null | Promise<string | null>
}

export function createTekioClient({ baseUrl, token }: ClientOptions) {
  const client = createFetchClient<paths>({ baseUrl })
  client.use({
    async onRequest({ request }) {
      const t = await token()
      if (t) request.headers.set('Authorization', `Bearer ${t}`)
      return request
    },
  })
  return client
}
