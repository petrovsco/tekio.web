import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

// RFC 0120: a save the API holds back for the person's yes brings the question
// up, and goes out again as it was after it. The API is a fake; every word and
// reading is invented.

vi.mock('../lib/session', () => ({ accessToken: () => 'token', signedOut: () => {}, onSignedOut: () => () => {}, startSession: async () => ({ signedIn: true }) }))

const WORDS = {
  version: 'words-1', title: 'Your health data', lines: ['Kept only if you agree.'], box: 'I agree.',
  withdraw: { title: 'Delete your health data?', lines: ['It goes at once.'] },
}
let given: { at: string } | null
let calls: Array<{ method: string; path: string; body: string }>

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
vi.stubGlobal('fetch', async (input: Request) => {
  const path = new URL(input.url).pathname
  const method = input.method
  const body = method === 'GET' ? '' : await input.text()
  calls.push({ method, path, body })
  expect(input.headers.get('authorization')).toBe('Bearer token')
  if (path === '/api/consent/health') {
    if (method === 'DELETE') { given = null; return new Response(null, { status: 204 }) }
    if (method === 'PUT') given = { at: '2026-12-31T09:00:00Z' }
    return json({ ...WORDS, given })
  }
  if (path === '/api/start') return json({ profile: { weekStartDay: 'monday' }, sections: [], plans: [], sessionPlans: [] })
  if (path.startsWith('/api/view/') || path.startsWith('/api/plans/')) return json({})
  if (!given) return json({ code: 'CONSENT_NEEDED', error: 'Not saved: only if you agree.' }, 403)
  return json({ id: 'new', ...JSON.parse(body) }, 201)
})

const { saveBodyweightEntry } = await import('../lib/db/bodyweight')
const { useAppStore } = await import('../store/app')
const { NotAgreed } = await import('../lib/knownError')
const { setAgreed } = await import('../lib/healthConsent')
const { ConsentAsked } = await import('../components/layout/ConsentAsked')
const { HealthConsentSheet } = await import('../components/layout/HealthConsentSheet')

const entry = { date: '2026-12-31', weight: 80.5 }
const saves = () => calls.filter(c => c.path === '/api/bodyweight')
const asks = () => calls.filter(c => c.path === '/api/consent/health' && c.method === 'GET')

beforeEach(() => {
  given = null
  calls = []
  setAgreed(false)
  useAppStore.setState({ toast: '' })
  window.matchMedia = (() => ({ matches: false })) as never
})
afterEach(cleanup)

describe('the yes to keeping health data', () => {
  it('is asked for by a save, and then the same save goes out again', async () => {
    render(<ConsentAsked />)
    const saved = saveBodyweightEntry(entry)
    const box = await screen.findByRole('checkbox', { name: 'I agree.' })
    expect(box).not.toBeChecked()
    expect(screen.getByRole('button', { name: 'Agree' })).toBeDisabled()
    fireEvent.click(box)
    fireEvent.click(screen.getByRole('button', { name: 'Agree' }))
    expect(await saved).toEqual({ id: 'new', ...entry })
    expect(saves().map(c => JSON.parse(c.body))).toEqual([entry, entry])
    expect(calls.find(c => c.method === 'PUT')!.body).toBe('{"version":"words-1"}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('leaves the entry unsaved after a no, and says so once', async () => {
    render(<ConsentAsked />)
    const saved = useAppStore.getState().withToast(async () => { await saveBodyweightEntry(entry) }, 'Saved.')
    fireEvent.click(await screen.findByRole('button', { name: 'Not now' }))
    expect(await saved).toBe(false)
    expect(useAppStore.getState().toast).toBe('Not saved: only if you agree.')
    expect(saves()).toHaveLength(1)
  })

  it('is one question for many entries saved at once', async () => {
    render(<ConsentAsked />)
    const saved = Promise.all([1, 2, 3].map(n => saveBodyweightEntry({ ...entry, weight: 80 + n })))
    fireEvent.click(await screen.findByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'Agree' }))
    expect((await saved).map(s => s.weight)).toEqual([81, 82, 83])
    expect(asks()).toHaveLength(1)
  })

  it('closes on Escape without closing what is under it', async () => {
    render(<ConsentAsked />)
    const under = vi.fn()
    document.addEventListener('keydown', under)
    const saved = saveBodyweightEntry(entry).catch((e: unknown) => e)
    await screen.findByRole('checkbox')
    fireEvent.keyDown(document.body, { key: 'Escape' })
    document.removeEventListener('keydown', under)
    expect(await saved).toBeInstanceOf(NotAgreed)
    expect(under).not.toHaveBeenCalled()
  })

  it('is taken back in Settings only after saying what that deletes', async () => {
    given = { at: '2026-12-31T09:00:00Z' }
    const closed = vi.fn()
    render(<HealthConsentSheet onClose={closed} />)
    expect(await screen.findByText(/^You agreed on 31 Dec/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Take back my yes' }))
    expect(screen.getByText('It goes at once.')).toBeInTheDocument()
    expect(calls.some(c => c.method === 'DELETE')).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Delete health data' }))
    await waitFor(() => expect(closed).toHaveBeenCalled())
    expect(calls.filter(c => c.method === 'DELETE' && c.path === '/api/consent/health')).toHaveLength(1)
    await waitFor(() => expect(calls.some(c => c.path === '/api/start')).toBe(true))
  })
})
