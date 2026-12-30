// A setting shows at once and is written behind it (src/lib/db/user.ts), so a
// view asked for in between waits: otherwise the API would compute it from the
// setting's old value (RFC 0118).
import { describe, it, expect, vi, beforeEach } from 'vitest'

const asked: string[] = []
let answer: { patch: (status: number) => void }

vi.mock('../lib/api', async original => {
  const real = await original<typeof import('../lib/api')>()
  const response = (status: number) => new Response(null, { status })
  return {
    ...real,
    api: {
      PATCH: (path: string) => {
        asked.push(`PATCH ${path}`)
        return new Promise(r => { answer = { patch: status => r({ response: response(status) }) } })
      },
      GET: (path: string) => {
        asked.push(`GET ${path}`)
        return Promise.resolve({ data: {}, response: response(200) })
      },
    },
  }
})

const { updateReadinessMethod } = await import('../lib/db/user')
const { loadProfileView } = await import('../lib/db/views')

describe('a view asked for while a setting is being written', () => {
  beforeEach(() => { asked.length = 0 })

  it('is asked for after the setting is saved', async () => {
    const saved = updateReadinessMethod('check_in')
    const view = loadProfileView('2026-12-30')
    await new Promise(r => setTimeout(r))
    expect(asked).toEqual(['PATCH /api/profile'])
    answer.patch(204)
    await Promise.all([saved, view])
    expect(asked).toEqual(['PATCH /api/profile', 'GET /api/view/profile'])
  })

  it('is still asked for when the setting could not be saved', async () => {
    const saved = updateReadinessMethod(null).catch((e: Error) => e.message)
    const view = loadProfileView('2026-12-30')
    answer.patch(500)
    await expect(saved).resolves.toContain('500')
    await view
    expect(asked).toEqual(['PATCH /api/profile', 'GET /api/view/profile'])
  })
})
