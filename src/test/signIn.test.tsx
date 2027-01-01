import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Refused } from '../lib/api'
import { SignIn } from '../components/layout/SignIn'
import { PasskeyFault } from '../lib/refusalWords'
import { waitFor as wait } from '../lib/utils'

// RFC 0119 step 2: the address, then the code. Every address is invented.

const sendCode = vi.hoisted(() => vi.fn(async (_email: string) => 'code-1'))
const answerCode = vi.hoisted(() => vi.fn(async (_id: string, _code: string) => {}))
vi.mock('../lib/auth', () => ({ sendCode, answerCode }))
const passkeys = vi.hoisted(() => ({
  passkeysWork: vi.fn(() => true),
  offerInField: vi.fn((_done: () => void, _refused: (err: unknown) => void) => () => {}),
  signInWithPasskey: vi.fn(async () => true),
  shouldOffer: vi.fn(async () => false),
  addPasskey: vi.fn(async () => true),
}))
vi.mock('../lib/passkeys', () => passkeys)
const sessionChanged = vi.hoisted(() => vi.fn())
vi.mock('../lib/session', () => ({ sessionChanged, signedOut: () => {} }))

const no = (code: string, more = {}) => new Refused({ code, ...more })
const EMAIL = 'someone@example.test'

const user = userEvent.setup()
const codeField = () => screen.findByLabelText('Code')
async function toTheCode() {
  render(<SignIn />)
  await user.type(screen.getByLabelText('Email'), `${EMAIL}{Enter}`)
  return codeField()
}

beforeEach(() => {
  sessionStorage.clear()
  sendCode.mockClear()
  answerCode.mockReset()
  sessionChanged.mockClear()
  Object.values(passkeys).forEach(f => f.mockClear())
})
afterEach(cleanup)

describe('the address', () => {
  it('cannot be sent until it looks like one', async () => {
    render(<SignIn />)
    const button = screen.getByRole('button', { name: 'Send code' })
    expect(button).toBeDisabled()
    await user.type(screen.getByLabelText('Email'), 'someone@example{Enter}')
    expect(button).toBeDisabled()
    expect(sendCode).not.toHaveBeenCalled()
  })

  it('says how long to wait after too many codes', async () => {
    sendCode.mockRejectedValueOnce(no('TOO_MANY_CODES', { waitSeconds: 41 }))
    render(<SignIn />)
    await user.type(screen.getByLabelText('Email'), `${EMAIL}{Enter}`)
    expect(await screen.findByRole('alert')).toHaveTextContent('in 41 seconds')
  })

  it.each([
    ['the server is off', no('UNAVAILABLE'), 'It is not your connection'],
    ['the server fails', new Error('/api/auth/v1/codes answered 502'), 'It is not your connection'],
    ['nothing comes back', new TypeError('Failed to fetch'), 'Check your connection'],
  ])('says whose fault it is when %s', async (_, err, words) => {
    sendCode.mockRejectedValueOnce(err)
    render(<SignIn />)
    await user.type(screen.getByLabelText('Email'), `${EMAIL}{Enter}`)
    expect(await screen.findByRole('alert')).toHaveTextContent(words)
  })
})

describe('the code', () => {
  it('is sent with its eighth digit, spaces or not', async () => {
    await user.type(await toTheCode(), '1234 567')
    expect(answerCode).not.toHaveBeenCalled()
    await user.type(await codeField(), '8')
    expect(answerCode).toHaveBeenCalledExactlyOnceWith('code-1', '12345678')
  })

  it('that is wrong says so, and typing replaces it', async () => {
    answerCode.mockRejectedValueOnce(no('WRONG_CODE', { triesLeft: 4 }))
    await user.type(await toTheCode(), '11111111')
    expect(await screen.findByRole('alert')).toHaveTextContent('4 tries left')
    await user.keyboard('22222222')
    expect(answerCode).toHaveBeenLastCalledWith('code-1', '22222222')
  })

  it.each([['CODE_ENDED', {}], ['WRONG_CODE', { triesLeft: 0 }]])('that is over (%s) leaves only a new one', async (code, more) => {
    answerCode.mockRejectedValueOnce(no(code, more))
    await user.type(await toTheCode(), '11111111')
    const again = await screen.findByRole('button', { name: 'Send a new code' })
    expect(await codeField()).toBeDisabled()
    sendCode.mockResolvedValueOnce('code-2')
    await user.click(again)
    expect(sendCode).toHaveBeenLastCalledWith(EMAIL)
    const field = await codeField()
    expect(field).toBeEnabled()
    await user.type(field, '22222222')
    expect(answerCode).toHaveBeenLastCalledWith('code-2', '22222222')
  })

  it('is still asked for after the phone dropped the page, until it runs out', async () => {
    await toTheCode()
    cleanup()
    render(<SignIn />)
    await user.type(await codeField(), '12345678')
    expect(answerCode).toHaveBeenCalledWith('code-1', '12345678')

    cleanup()
    await toTheCode()
    cleanup()
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 10 * 60_000 })
    render(<SignIn />)
    expect(screen.getByLabelText('Email')).toBeInTheDocument()
    vi.useRealTimers()
  })

  it('can be given up for another address', async () => {
    await toTheCode()
    await user.click(screen.getByRole('button', { name: 'Use a different address' }))
    expect(screen.getByLabelText('Email')).toHaveValue(EMAIL)
    expect(sessionStorage.length).toBe(0)
  })
})

describe('a passkey', () => {
  const press = (name: string) => user.click(screen.getByRole('button', { name }))

  it('signs in with the button, and says nothing when the window is closed', async () => {
    passkeys.signInWithPasskey.mockResolvedValueOnce(false)
    render(<SignIn />)
    expect(screen.getByLabelText('Email')).toHaveAttribute('autocomplete', 'email webauthn')
    await press('Use a passkey')
    expect(sessionChanged).not.toHaveBeenCalled()
    expect(screen.queryByRole('alert')).toBeNull()
    // The field lists them again: the button took the browser's question.
    expect(passkeys.offerInField).toHaveBeenCalledTimes(2)
    await press('Use a passkey')
    expect(sessionChanged).toHaveBeenCalledOnce()
  })

  it('that is refused leaves the code', async () => {
    passkeys.signInWithPasskey.mockRejectedValueOnce(no('PASSKEY_REFUSED'))
    render(<SignIn />)
    await press('Use a passkey')
    expect(await screen.findByRole('alert')).toHaveTextContent('Use a code from your email')
    await user.type(screen.getByLabelText('Email'), EMAIL)
    expect(screen.getByRole('button', { name: 'Send code' })).toBeEnabled()
  })

  it('has no button where the browser knows none', () => {
    passkeys.passkeysWork.mockReturnValueOnce(false)
    render(<SignIn />)
    expect(screen.queryByRole('button', { name: 'Use a passkey' })).toBeNull()
  })

  it('is offered after a code, and can be left for later', async () => {
    await user.type(await toTheCode(), '12345678')
    expect(sessionChanged).toHaveBeenCalledOnce()
    cleanup()
    sessionChanged.mockClear()
    passkeys.shouldOffer.mockResolvedValueOnce(true)
    await user.type(await toTheCode(), '12345678')
    expect(await screen.findByText('Skip the code next time?')).toBeInTheDocument()
    expect(sessionChanged).not.toHaveBeenCalled()
    await press('Not now')
    expect(sessionChanged).toHaveBeenCalledOnce()
    expect(passkeys.addPasskey).not.toHaveBeenCalled()
  })

  it('that is offered can be made there, tried again, or refused', async () => {
    passkeys.shouldOffer.mockResolvedValueOnce(true)
    await user.type(await toTheCode(), '12345678')
    await screen.findByText('Skip the code next time?')
    passkeys.addPasskey.mockResolvedValueOnce(false)
    await press('Add a passkey')
    expect(sessionChanged).not.toHaveBeenCalled()
    passkeys.addPasskey.mockRejectedValueOnce(new PasskeyFault('InvalidStateError'))
    await press('Add a passkey')
    expect(await screen.findByRole('alert')).toHaveTextContent('already has a passkey')
    passkeys.addPasskey.mockRejectedValueOnce(new PasskeyFault('UnknownError'))
    await press('Add a passkey')
    expect(await screen.findByRole('alert')).toHaveTextContent('Your browser could not')
    await press('Add a passkey')
    expect(sessionChanged).toHaveBeenCalledOnce()
  })
})

describe('a wait in words', () => {
  it.each([[1, '1 second'], [60, '60 seconds'], [90, '2 minutes'], [3000, '50 minutes'], [80_000, '23 hours']])('%i', (s, words) => {
    expect(wait(s)).toBe(words)
  })
})
