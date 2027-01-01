import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Refused } from '../lib/api'
import { AddPasskey, ChangeEmail, DeleteAccount, RemovePasskey, RenamePasskey } from '../components/tabs/account/AccountSheets'
import { UndoPage } from '../components/pages/UndoPage'

// RFC 0119 steps 3 and 4: what changes the account. Every address is invented.

const auth = vi.hoisted(() => ({
  sendConfirmCode: vi.fn(async () => 'proof-1'),
  confirmItIsMe: vi.fn(async (_id: string, _code: string) => {}),
  sendChangeCode: vi.fn(async (_email: string) => 'change-1'),
  changeEmail: vi.fn(async (_id: string, _code: string) => {}),
  deleteAccount: vi.fn(async () => {}),
  undo: vi.fn(async (_key: string) => 'old@example.test'),
}))
vi.mock('../lib/auth', () => auth)
const passkeys = vi.hoisted(() => ({
  passkeysWork: vi.fn(() => true),
  confirmWithPasskey: vi.fn(async () => true),
  addPasskey: vi.fn(async () => true),
  removePasskey: vi.fn(async (_id: string) => {}),
  renamePasskey: vi.fn(async (_id: string, _name: string) => {}),
}))
vi.mock('../lib/passkeys', () => passkeys)

const no = (code: string, more = {}) => new Refused({ code, ...more })
const OLD = 'old@example.test'
const NEW = 'new@example.test'
const user = userEvent.setup()
const code = () => screen.findByLabelText('Code')

// jsdom has neither; a sheet asks which pointer the person has, and brings the
// field in view.
vi.stubGlobal('matchMedia', () => ({ matches: false }))
Element.prototype.scrollIntoView = () => {}

beforeEach(() => { [...Object.values(auth), ...Object.values(passkeys)].forEach(f => f.mockClear()) })
afterEach(cleanup)

describe('changing the email', () => {
  const changed = vi.fn()
  const askFor = async (address: string, hasPasskey = false) => {
    render(<ChangeEmail email={OLD} hasPasskey={hasPasskey} onClose={() => {}} onChanged={changed} />)
    await user.type(screen.getByLabelText('New email'), `${address}{Enter}`)
  }
  beforeEach(() => changed.mockClear())

  it('proves the new address, and asks nothing more after a fresh sign-in', async () => {
    await askFor(NEW)
    await user.type(await code(), '12345678')
    expect(auth.changeEmail).toHaveBeenCalledExactlyOnceWith('change-1', '12345678')
    expect(changed).toHaveBeenCalledOnce()
    expect(auth.sendConfirmCode).not.toHaveBeenCalled()
  })

  it('asks “Is it you?” when the API wants to know, then goes on by itself', async () => {
    auth.sendChangeCode.mockRejectedValueOnce(no('FRESH_SIGN_IN_NEEDED'))
    await askFor(NEW)
    await screen.findByText('Is it you?')
    expect(screen.getByRole('status')).toHaveTextContent(OLD)
    await user.type(await code(), '11111111')
    expect(auth.confirmItIsMe).toHaveBeenCalledExactlyOnceWith('proof-1', '11111111')
    expect(await screen.findByText(NEW)).toBeInTheDocument()
    expect(auth.sendChangeCode).toHaveBeenCalledTimes(2)
    // The second question starts empty.
    expect(await code()).toHaveValue('')
    await user.type(await code(), '22222222')
    expect(auth.changeEmail).toHaveBeenCalledExactlyOnceWith('change-1', '22222222')
  })

  it('asks “Is it you?” again when a new code is wanted after the 10 minutes', async () => {
    await askFor(NEW)
    await code()
    auth.sendChangeCode.mockRejectedValueOnce(no('FRESH_SIGN_IN_NEEDED')).mockResolvedValueOnce('change-2')
    await user.click(screen.getByRole('button', { name: 'Send a new code' }))
    await screen.findByText('Is it you?')
    expect(screen.queryByRole('alert')).toBeNull()
    await user.type(await code(), '11111111')
    expect(await screen.findByText(NEW)).toBeInTheDocument()
    await user.type(await code(), '22222222')
    expect(auth.changeEmail).toHaveBeenCalledExactlyOnceWith('change-2', '22222222')
  })

  it('that is taken leaves only another address', async () => {
    auth.changeEmail.mockRejectedValueOnce(no('EMAIL_TAKEN'))
    await askFor(NEW)
    await user.type(await code(), '12345678')
    expect(await screen.findByRole('alert')).toHaveTextContent('Another account has that address')
    expect(screen.queryByRole('button', { name: 'Send a new code' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Use a different address' }))
    expect(screen.getByLabelText('New email')).toHaveValue(NEW)
    expect(changed).not.toHaveBeenCalled()
  })

  it('to the address it has already says so', async () => {
    auth.sendChangeCode.mockRejectedValueOnce(no('EMAIL_TAKEN'))
    await askFor(OLD)
    expect(await screen.findByRole('alert')).toHaveTextContent('your address already')
  })
})

describe('“Is it you?” for somebody with a passkey', () => {
  const press = (name: string) => user.click(screen.getByRole('button', { name }))
  const toTheQuestion = async (hasPasskey = true) => {
    auth.deleteAccount.mockRejectedValueOnce(no('FRESH_SIGN_IN_NEEDED'))
    render(<DeleteAccount email={OLD} hasPasskey={hasPasskey} onClose={() => {}} />)
    await press('Delete my account')
    await screen.findByText('Is it you?')
  }

  it('sends no email, and goes on after the passkey', async () => {
    await toTheQuestion()
    expect(auth.sendConfirmCode).not.toHaveBeenCalled()
    passkeys.confirmWithPasskey.mockResolvedValueOnce(false)
    await press('Use a passkey')
    expect(auth.deleteAccount).toHaveBeenCalledOnce()
    await press('Use a passkey')
    expect(await screen.findByText(/are deleted/)).toBeInTheDocument()
    expect(auth.deleteAccount).toHaveBeenCalledTimes(2)
    expect(auth.sendConfirmCode).not.toHaveBeenCalled()
  })

  it('leaves the code to somebody whose passkey is elsewhere', async () => {
    await toTheQuestion()
    passkeys.confirmWithPasskey.mockRejectedValueOnce(no('PASSKEY_REFUSED'))
    await press('Use a passkey')
    expect(await screen.findByRole('alert')).toHaveTextContent('not accepted')
    await press('Email me a code')
    await user.type(await code(), '11111111')
    expect(auth.confirmItIsMe).toHaveBeenCalledExactlyOnceWith('proof-1', '11111111')
    expect(await screen.findByText(/are deleted/)).toBeInTheDocument()
  })

  it('goes straight to the code where the browser knows no passkeys', async () => {
    passkeys.passkeysWork.mockReturnValueOnce(false)
    await toTheQuestion()
    expect(auth.sendConfirmCode).toHaveBeenCalledOnce()
    expect(screen.queryByRole('button', { name: 'Use a passkey' })).toBeNull()
  })
})

describe('the passkeys of the account', () => {
  const press = (name: string) => user.click(screen.getByRole('button', { name }))
  const KEY = { id: 'p1', name: 'Chrome, Windows' }
  const ok = vi.fn()
  beforeEach(() => ok.mockClear())

  it('one is added, after “Is it you?” when it is asked, and not when the window is closed', async () => {
    passkeys.addPasskey.mockResolvedValueOnce(false)
    render(<AddPasskey email={OLD} hasPasskey={false} onClose={() => {}} onAdded={ok} />)
    await press('Add a passkey')
    expect(ok).not.toHaveBeenCalled()
    passkeys.addPasskey.mockRejectedValueOnce(no('FRESH_SIGN_IN_NEEDED'))
    await press('Add a passkey')
    await user.type(await code(), '11111111')
    await vi.waitFor(() => expect(ok).toHaveBeenCalledOnce())
    expect(passkeys.addPasskey).toHaveBeenCalledTimes(3)
  })

  it('one is removed only after the button', async () => {
    render(<RemovePasskey email={OLD} passkey={KEY} onClose={() => {}} onRemoved={ok} />)
    expect(passkeys.removePasskey).not.toHaveBeenCalled()
    await press('Remove it')
    expect(passkeys.removePasskey).toHaveBeenCalledExactlyOnceWith('p1')
    expect(ok).toHaveBeenCalledOnce()
  })

  it('one is renamed, or says why not', async () => {
    render(<RenamePasskey passkey={KEY} onClose={() => {}} onRenamed={ok} />)
    const field = screen.getByLabelText('Name')
    passkeys.renamePasskey.mockRejectedValueOnce(no('NAME_NOT_VALID'))
    await user.clear(field)
    await user.type(field, '…{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent('a letter or a number')
    await user.clear(field)
    await user.type(field, 'My phone{Enter}')
    expect(passkeys.renamePasskey).toHaveBeenLastCalledWith('p1', 'My phone')
    expect(ok).toHaveBeenCalledOnce()
  })
})

describe('deleting the account', () => {
  const press = () => user.click(screen.getByRole('button', { name: 'Delete my account' }))

  it('waits for the button, and for “Is it you?” when it is asked', async () => {
    auth.deleteAccount.mockRejectedValueOnce(no('FRESH_SIGN_IN_NEEDED'))
    render(<DeleteAccount email={OLD} hasPasskey={false} onClose={() => {}} />)
    expect(auth.deleteAccount).not.toHaveBeenCalled()
    await press()
    auth.confirmItIsMe.mockRejectedValueOnce(no('WRONG_CODE', { triesLeft: 4 }))
    await user.type(await code(), '11111111')
    expect(await screen.findByRole('alert')).toHaveTextContent('4 tries left')
    expect(auth.deleteAccount).toHaveBeenCalledOnce()
    await user.keyboard('22222222')
    expect(await screen.findByText(/are deleted/)).toBeInTheDocument()
    expect(auth.deleteAccount).toHaveBeenCalledTimes(2)
  })

  it('that got no answer is not said to be done', async () => {
    auth.deleteAccount.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    render(<DeleteAccount email={OLD} hasPasskey={false} onClose={() => {}} />)
    await press()
    expect(await screen.findByRole('alert')).toHaveTextContent('No answer from the server')
    expect(screen.getByRole('button', { name: 'Delete my account' })).toBeEnabled()
  })
})

describe('“It was not me”', () => {
  const open = (hash: string) => { window.history.replaceState(null, '', `/undo${hash}`); render(<UndoPage />) }
  const press = () => user.click(screen.getByRole('button', { name: 'It was not me' }))

  it('takes the key off the address bar, and does nothing by itself', async () => {
    open('#tku1_key')
    expect(window.location.href).not.toContain('tku1_key')
    expect(auth.undo).not.toHaveBeenCalled()
    await press()
    expect(auth.undo).toHaveBeenCalledExactlyOnceWith('tku1_key')
    expect(await screen.findByRole('status')).toHaveTextContent(OLD)
  })

  it('says when the link is over, and has no button without a key', async () => {
    auth.undo.mockRejectedValueOnce(no('UNDO_ENDED'))
    open('#tku1_key')
    await press()
    expect(await screen.findByRole('alert')).toHaveTextContent('no longer works')
    cleanup()
    open('')
    expect(screen.queryByRole('button')).toBeNull()
  })
})
