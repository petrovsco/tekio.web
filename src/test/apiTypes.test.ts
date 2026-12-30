import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import pkg from '../../package.json'

describe('the API\'s types (RFC 0118 step 5)', () => {
  it('were written at the commit package.json pins', () => {
    // Moving the pin by hand would leave the types behind: `npm run api:types` does both.
    const [header] = readFileSync('src/api/schema.ts', 'utf8').split('\n')
    expect(pkg.tekioApi).toMatch(/^[0-9a-f]{40}$/)
    expect(header).toContain(`petrovsco/tekio.api at ${pkg.tekioApi}.`)
  })
})
